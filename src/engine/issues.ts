/**
 * Operational issue detection: turns a cluster into an issue with priority,
 * evidence strength, anomaly statistics, hypotheses and a timeline.
 */
import type { Complaint, OperationalIssue, Priority, TimelineEvent } from '@/types/domain';
import { CATEGORIES } from '@/config/taxonomy';
import type { EngineContext } from './context';
import { generateHypotheses } from './hypotheses';
import { relevantOperationalRecords } from './relationship';
import { formatTime } from '@/utils/time';
import type { SignalId } from './concepts';

export function mode<T>(arr: T[]): T {
  const m = new Map<T, number>();
  for (const x of arr) m.set(x, (m.get(x) ?? 0) + 1);
  return [...m.entries()].sort((a, b) => b[1] - a[1])[0][0];
}

/** Poisson-style anomaly: complaints at the location during the window vs the season baseline. */
export function detectAnomaly(cluster: Complaint[], all: Complaint[]) {
  const loc = mode(cluster.map((c) => c.locationId));
  const times = cluster.map((c) => Date.parse(c.createdAt));
  const start = Math.min(...times);
  const end = Math.max(...times);
  const windowH = Math.max(1, (end - start) / 3_600_000);
  const atLoc = all.filter((c) => c.locationId === loc);
  const observed = atLoc.filter((c) => {
    const t = Date.parse(c.createdAt);
    return t >= start && t <= end;
  }).length;
  const allTimes = all.map((c) => Date.parse(c.createdAt));
  const seasonH = Math.max(windowH, (Math.max(...allTimes) - Math.min(...allTimes)) / 3_600_000);
  const outside = atLoc.length - observed;
  const baseline = Math.max(0.25, (outside / Math.max(1, seasonH - windowH)) * windowH);
  const zScore = (observed - baseline) / Math.sqrt(baseline);
  return { observed, baseline: Math.round(baseline * 100) / 100, zScore: Math.round(zScore * 10) / 10 };
}

export function computePriority(cluster: Complaint[], signals: SignalId[], z: number): Priority {
  let p = 0;
  if (cluster.length >= 4) p += 1;
  if (cluster.length >= 8) p += 1;
  if (new Set(cluster.map((c) => c.category)).size >= 3) p += 1;
  if (signals.includes('health_risk') || signals.includes('heat_exposure')) p += 1;
  if (z >= 3) p += 1;
  return p >= 4 ? 'critical' : p === 3 ? 'high' : p === 2 ? 'medium' : 'low';
}

export function buildIssue(args: {
  id: string;
  cluster: Complaint[];
  all: Complaint[];
  avgScore: number;
  ctx: EngineContext;
  detectedAt: string;
}): OperationalIssue {
  const { id, cluster, ctx } = args;
  const sorted = [...cluster].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const signals = [...new Set(sorted.flatMap((c) => ctx.profile(c).signals))];
  const records = relevantOperationalRecords(sorted, signals, ctx);
  const locationId = mode(sorted.map((c) => c.locationId));
  const groups = sorted.map((c) => c.groupId).filter(Boolean) as string[];
  const groupId = groups.length ? mode(groups) : undefined;
  const locName = ctx.locations.get(locationId)?.name ?? locationId;
  const hyp = generateHypotheses(sorted, records, args.avgScore, ctx, groupId ?? 'غير محددة', locName, id);
  const anomaly = detectAnomaly(sorted, args.all);
  const categories = [...new Set(sorted.map((c) => c.category))];
  const timeline: TimelineEvent[] = [
    ...records.map((r) => ({
      at: r.actualAt ?? r.scheduledAt,
      kind: 'operational' as const,
      label: `${r.description}${r.delayMinutes ? ` — تأخير ${r.delayMinutes} دقيقة` : ''} (مجدول ${formatTime(r.scheduledAt)})`,
      refId: r.id,
    })),
    ...sorted.map((c) => ({ at: c.createdAt, kind: 'complaint' as const, label: `${c.id}: ${c.title}`, refId: c.id })),
  ].sort((a, b) => a.at.localeCompare(b.at));
  const primary = hyp.hypotheses[0];
  const effects = hyp.consequences.length ? hyp.consequences.length : 0;
  return {
    id,
    title: hyp.title,
    description: `رُصدت ${sorted.length} شكاوى من ${categories.length} تصنيفات (${categories
      .map((c) => CATEGORIES[c].label)
      .join('، ')}) في ${locName} خلال فترة متقاربة${groupId ? ` للمجموعة ${groupId}` : ''}. يشير التحليل إلى سبب مشترك محتمل يفسر ${effects ? 'آثارًا متتابعة على عدة خدمات' : 'هذه الشكاوى'}، ويحتاج إلى تحقق قبل اعتماده.`,
    complaintIds: sorted.map((c) => c.id),
    categories,
    services: categories.map((c) => CATEGORIES[c].service),
    agencies: [...new Set(categories.map((c) => CATEGORIES[c].agency))],
    locationId,
    groupId,
    windowStart: sorted[0].createdAt,
    windowEnd: sorted[sorted.length - 1].createdAt,
    priority: computePriority(sorted, signals, anomaly.zScore),
    status: 'new',
    band: primary.band,
    evidenceScore: Math.round(args.avgScore * 100) / 100,
    hypotheses: hyp.hypotheses,
    responsibleAgency: CATEGORIES[primary.upstreamCategory].agency,
    detectedAt: args.detectedAt,
    firstComplaintAt: sorted[0].createdAt,
    infoRequests: [],
    operationalRecordIds: records.map((r) => r.id),
    anomaly,
    origin: 'engine',
    timeline,
    rootSignal: hyp.root,
  };
}
