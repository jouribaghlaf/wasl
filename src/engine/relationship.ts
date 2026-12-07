/**
 * Multi-factor relationship scoring with explanations (Explainable AI).
 *
 *   content  = max(semantic, 0.85 × serviceLink)          — what the complaints are about
 *   context  = 0.40 × temporal + 0.35 × geo + 0.25 × group — when / where / who
 *   score    = 0.35 × content + 0.45 × context + 0.10 × operational + 0.05 × provider + 0.05 × sequence
 *
 * Gates (prevent linking on wording alone):
 *   - no temporal proximity (temporal < 0.1)          → score capped at 0.40
 *   - different place AND different group             → score capped at 0.40
 *   - no content relation (content < 0.2)             → score capped at 0.40
 *
 * The score is an evidence-strength index, not a calibrated probability.
 */
import type { Complaint, ComplaintRelationship, Evidence, EvidenceBand, FactorScores, OperationalRecord } from '@/types/domain';
import { CATEGORIES } from '@/config/taxonomy';
import { haversineKm } from '@/utils/geo';
import { formatDuration, formatTime, hoursBetween } from '@/utils/time';
import { CAUSAL_EDGES, serviceLink, SIGNAL_LABELS, type SignalId } from './concepts';
import { semanticSimilarity } from './embeddings';
import type { EngineContext } from './context';

export interface PairScore {
  score: number;
  band: EvidenceBand | null;
  factors: FactorScores;
  evidence: Evidence[];
  gated: string[];
  semanticRaw: number;
  operationalRecordIds: string[];
}

const RECORD_SIGNALS: Record<OperationalRecord['type'], SignalId[]> = {
  bus_trip: ['transport_disruption', 'late_arrival', 'prolonged_waiting', 'schedule_slip', 'heat_exposure'],
  meal_distribution: ['meal_missed', 'meal_quality', 'crowding'],
  hvac: ['hvac_failure', 'heat_exposure', 'health_risk', 'water_shortage'],
  housing_readiness: ['housing_not_ready', 'late_arrival', 'prolonged_waiting'],
  cleaning_round: ['sanitation_failure', 'water_shortage'],
};

export function bandFor(score: number, ctx: EngineContext): EvidenceBand | null {
  if (score >= Math.max(ctx.settings.linkThreshold + 0.12, 0.74)) return 'strong';
  if (score >= ctx.settings.linkThreshold) return 'moderate';
  if (score >= ctx.settings.reviewThreshold) return 'weak';
  return null;
}

export function relevantOperationalRecords(complaints: Complaint[], signals: SignalId[], ctx: EngineContext): OperationalRecord[] {
  const times = complaints.map((c) => Date.parse(c.createdAt));
  const lo = Math.min(...times) - 4 * 3_600_000;
  const hi = Math.max(...times) + 1 * 3_600_000;
  const groups = new Set(complaints.map((c) => c.groupId).filter(Boolean));
  const locs = new Set(complaints.map((c) => c.locationId));
  return ctx.operational.filter((r) => {
    if (r.status === 'on_time' || r.status === 'ok') return false;
    const t = Date.parse(r.actualAt ?? r.scheduledAt);
    const ts = Date.parse(r.scheduledAt);
    if ((t < lo || t > hi) && (ts < lo || ts > hi)) return false;
    if (!((r.groupId && groups.has(r.groupId)) || locs.has(r.locationId))) return false;
    return RECORD_SIGNALS[r.type].some((s) => signals.includes(s));
  });
}

export function describeRecord(r: OperationalRecord, ctx: EngineContext): string {
  const loc = ctx.locations.get(r.locationId)?.name ?? r.locationId;
  const sched = formatTime(r.scheduledAt);
  const actual = r.actualAt ? formatTime(r.actualAt) : 'لم يُسجل';
  const delay = r.delayMinutes ? ` — تأخير ${formatDuration(r.delayMinutes)}` : '';
  return `${r.description} (${loc}${r.groupId ? `، المجموعة ${r.groupId}` : ''}) — المجدول ${sched}، الفعلي ${actual}${delay}. المصدر: ${r.provider}`;
}

export function scorePair(a: Complaint, b: Complaint, ctx: EngineContext): PairScore {
  const pa = ctx.profile(a);
  const pb = ctx.profile(b);
  const evidence: Evidence[] = [];
  const gated: string[] = [];

  // 1. semantic similarity
  const sem = semanticSimilarity(pa.vector, pb.vector);
  const semantic = Math.min(1, sem.score / 0.75);

  // 2. cross-category service dependency
  // Signals inferred only from the CRM category are too weak to support a causal link.
  const link = pa.inferredOnly || pb.inferredOnly ? { strength: 0 } as ReturnType<typeof serviceLink> : serviceLink(pa.signals, pb.signals);
  const serviceStrength = link.strength;

  // 3. temporal proximity
  const hours = hoursBetween(a.createdAt, b.createdAt);
  const temporal = Math.exp(-hours / ctx.settings.temporalWindowHours);

  // 4. geographic proximity
  const la = ctx.locations.get(a.locationId);
  const lb = ctx.locations.get(b.locationId);
  const km = la && lb ? haversineKm(la, lb) : 99;
  const geo = a.locationId === b.locationId ? 1 : Math.max(0, 1 - km / ctx.settings.geoRadiusKm);

  // 5. operational group
  const group = a.groupId && b.groupId ? (a.groupId === b.groupId ? 1 : 0) : 0;

  // 6. shared provider
  const provA = a.groupId ? ctx.groupProviders.get(a.groupId) : undefined;
  const provB = b.groupId ? ctx.groupProviders.get(b.groupId) : undefined;
  const sharedProvider = provA && provB ? [...provA].find((p) => provB.has(p)) : undefined;
  const provider = sharedProvider ? 1 : 0;

  // 7. supporting operational data
  const records = relevantOperationalRecords([a, b], [...pa.signals, ...pb.signals], ctx);
  const operational = records.length ? 1 : 0;

  // 8. chronological consistency: cause recorded before effect
  const [first, second] = Date.parse(a.createdAt) <= Date.parse(b.createdAt) ? [pa, pb] : [pb, pa];
  const sequence = CAUSAL_EDGES.some((e) => first.signals.includes(e.from) && second.signals.includes(e.to)) ? 1 : 0;

  const content = Math.max(semantic, 0.85 * serviceStrength);
  const context = 0.4 * temporal + 0.35 * geo + 0.25 * group;
  let score = 0.35 * content + 0.45 * context + 0.1 * operational + 0.05 * provider + 0.05 * sequence;

  if (temporal < 0.1) gated.push('time');
  if (geo === 0 && group === 0) gated.push('place');
  if (content < 0.2) gated.push('content');
  if (gated.length) {
    // Same time/place but unclear content → keep visible for human review only.
    const reviewOnly = gated.length === 1 && gated[0] === 'content' && context >= 0.6;
    score = Math.min(score, reviewOnly ? 0.5 : 0.4);
  } else if (content < 0.45 || pa.inferredOnly || pb.inferredOnly) {
    // Context alone cannot create a link: vague content stays in the review band.
    gated.push('content_weak');
    score = Math.min(score, ctx.settings.linkThreshold - 0.01);
  }

  // ---- explanations -------------------------------------------------
  if (semantic >= 0.35)
    evidence.push({
      kind: 'semantic',
      label: 'تشابه دلالي في المحتوى',
      detail: `مفاهيم مشتركة: ${pa.concepts.filter((c) => pb.concepts.includes(c)).join('، ') || 'تقارب في الصياغة'}`,
      weight: 0.35 * semantic,
      supports: true,
    });
  if (serviceStrength > 0 && a.category !== b.category)
    evidence.push({
      kind: 'serviceLink',
      label: `علاقة تشغيلية محتملة بين ${CATEGORIES[a.category].label} و${CATEGORIES[b.category].label}`,
      detail: link.explanation ?? '',
      weight: 0.3 * serviceStrength,
      supports: true,
    });
  else if (serviceStrength > 0 && link.from)
    evidence.push({ kind: 'serviceLink', label: 'الحدث التشغيلي نفسه', detail: link.explanation ?? SIGNAL_LABELS[link.from], weight: 0.3 * serviceStrength, supports: true });
  if (temporal >= 0.3)
    evidence.push({
      kind: 'temporal',
      label: 'سُجلتا خلال فترة زمنية متقاربة',
      detail: `الفارق بين التسجيلين ${formatDuration(hours * 60)}`,
      weight: 0.4 * temporal * 0.45,
      supports: true,
    });
  if (geo >= 0.5)
    evidence.push({
      kind: 'geo',
      label: a.locationId === b.locationId ? 'تخصان الموقع نفسه' : 'موقعان متجاوران',
      detail: a.locationId === b.locationId ? (la?.name ?? '') : `${la?.name} و${lb?.name} (${km.toFixed(1)} كم)`,
      weight: 0.35 * geo * 0.45,
      supports: true,
    });
  if (group === 1)
    evidence.push({ kind: 'group', label: 'تتعلقان بالمجموعة التشغيلية نفسها', detail: `المجموعة ${a.groupId}`, weight: 0.25 * 0.45, supports: true });
  if (provider)
    evidence.push({ kind: 'provider', label: 'مقدم الخدمة نفسه', detail: sharedProvider!, weight: 0.05, supports: true });
  for (const r of records.slice(0, 2))
    evidence.push({ kind: 'operational', label: 'بيانات تشغيلية (تجريبية) داعمة', detail: describeRecord(r, ctx), weight: 0.1, supports: true });
  if (sequence)
    evidence.push({ kind: 'sequence', label: 'تسلسل زمني متسق', detail: 'الشكوى المرتبطة بالسبب المحتمل سُجلت قبل الشكوى المرتبطة بالأثر', weight: 0.05, supports: true });

  if (gated.includes('time'))
    evidence.push({ kind: 'counter', label: 'فارق زمني كبير', detail: `سُجلتا بفارق ${formatDuration(hours * 60)} — خارج نافذة التقارب الزمني`, weight: 0, supports: false });
  if (gated.includes('place'))
    evidence.push({
      kind: 'counter',
      label: 'موقعان مختلفان ومجموعتان مختلفتان',
      detail: `${la?.name ?? a.locationId} و${lb?.name ?? b.locationId} (${km.toFixed(1)} كم)`,
      weight: 0,
      supports: false,
    });
  else if (a.groupId && b.groupId && a.groupId !== b.groupId)
    evidence.push({ kind: 'counter', label: 'مجموعتان تشغيليتان مختلفتان', detail: `${a.groupId} و${b.groupId}`, weight: 0, supports: false });
  if (gated.includes('content_weak'))
    evidence.push({ kind: 'counter', label: 'المحتوى غير محدد بما يكفي', detail: 'التقارب في الزمان والمكان وحده لا يكفي للربط — تحتاج مراجعة بشرية', weight: 0, supports: false });
  if (gated.includes('content'))
    evidence.push({ kind: 'counter', label: 'لا توجد علاقة دلالية أو تشغيلية معروفة', detail: 'المحتوى لا يشير إلى حدث مشترك', weight: 0, supports: false });

  evidence.sort((x, y) => Number(y.supports) - Number(x.supports) || y.weight - x.weight);
  const round = (n: number) => Math.round(n * 1000) / 1000;
  score = round(score);
  return {
    score,
    band: bandFor(score, ctx),
    factors: {
      semantic: round(semantic),
      serviceLink: round(serviceStrength),
      temporal: round(temporal),
      geo: round(geo),
      group,
      provider,
      operational,
      sequence,
    },
    evidence,
    gated,
    semanticRaw: round(sem.score),
    operationalRecordIds: records.map((r) => r.id),
  };
}

export function pairId(a: string, b: string) {
  return a < b ? `REL:${a}|${b}` : `REL:${b}|${a}`;
}

export function toRelationship(a: Complaint, b: Complaint, s: PairScore, at: string): ComplaintRelationship {
  const [x, y] = a.id < b.id ? [a, b] : [b, a];
  return {
    id: pairId(x.id, y.id),
    sourceId: x.id,
    targetId: y.id,
    score: s.score,
    band: s.band ?? 'weak',
    factors: s.factors,
    evidence: s.evidence,
    status: 'suggested',
    createdAt: at,
  };
}
