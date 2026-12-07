/**
 * Analysis pipeline orchestration.
 *
 *  CRM complaint → normalisation → semantic profile → candidate retrieval →
 *  multi-factor relationship scoring → decision (attach / new issue / review /
 *  standalone) → explanations.
 *
 * Pure functions: no I/O, no clock, no randomness — fully testable.
 */
import type { Complaint, ComplaintRelationship, Evidence, EvidenceBand, FactorScores, OperationalIssue } from '@/types/domain';
import { clusterComplaints } from './cluster';
import type { EngineContext } from './context';
import { pairId, scorePair, type PairScore } from './relationship';
import { SIGNAL_LABELS } from './concepts';

export interface CandidateMatch {
  complaintId: string;
  score: number;
  band: EvidenceBand | null;
  factors: FactorScores;
  evidence: Evidence[];
  gated: string[];
  semanticRaw: number;
  issueId?: string;
}

export type AnalysisDecision = 'attach' | 'new_issue' | 'review' | 'standalone';

export interface AnalysisOutcome {
  complaintId: string;
  decision: AnalysisDecision;
  issueId?: string;
  clusterIds?: string[];
  links: CandidateMatch[];
  excludedSimilar: CandidateMatch[];
  steps: { stage: string; message: string }[];
  concepts: string[];
  signals: string[];
  embedder: { id: string; label: string; neural: boolean };
  pairScores: Map<string, PairScore>;
}

export function analyzeComplaint(
  target: Complaint,
  complaints: Complaint[],
  issues: OperationalIssue[],
  relationships: ComplaintRelationship[],
  ctx: EngineContext,
): AnalysisOutcome {
  const steps: AnalysisOutcome['steps'] = [];
  const profile = ctx.profile(target);
  steps.push({ stage: 'normalize', message: 'توحيد النص العربي: إزالة التشكيل وتوحيد الهمزات والتاء المربوطة والأرقام' });
  steps.push({
    stage: 'semantic',
    message: `استخراج المفاهيم: ${profile.concepts.length ? profile.concepts.join('، ') : 'لا توجد مفاهيم معروفة'} — الإشارات التشغيلية: ${profile.signals.map((s) => SIGNAL_LABELS[s]).join('، ')}`,
  });

  const rejected = new Set(relationships.filter((r) => r.status === 'rejected').map((r) => r.id));
  const confirmed = new Set(relationships.filter((r) => r.status === 'confirmed').map((r) => r.id));
  const pairScores = new Map<string, PairScore>();
  const others = complaints.filter((c) => c.id !== target.id);
  const matches: CandidateMatch[] = others.map((o) => {
    const s = scorePair(target, o, ctx);
    pairScores.set(pairId(target.id, o.id), s);
    return {
      complaintId: o.id,
      score: rejected.has(pairId(target.id, o.id)) ? 0 : s.score,
      band: rejected.has(pairId(target.id, o.id)) ? null : s.band,
      factors: s.factors,
      evidence: s.evidence,
      gated: s.gated,
      semanticRaw: s.semanticRaw,
      issueId: o.issueId,
    };
  });
  steps.push({ stage: 'compare', message: `مقارنة الشكوى مع ${others.length} شكوى سابقة و${issues.length} مشكلة تشغيلية قائمة` });

  const { linkThreshold, reviewThreshold, minClusterSize } = ctx.settings;
  const links = matches.filter((m) => m.score >= reviewThreshold).sort((a, b) => b.score - a.score);
  const strong = links.filter((m) => m.score >= linkThreshold || confirmed.has(pairId(target.id, m.complaintId)));
  const excludedSimilar = matches
    .filter((m) => m.semanticRaw >= 0.4 && m.score < reviewThreshold)
    .sort((a, b) => b.semanticRaw - a.semanticRaw)
    .slice(0, 3);
  steps.push({
    stage: 'context',
    message: `تقييم التقارب الزمني والجغرافي والمجموعة التشغيلية: ${strong.length} علاقة قوية، ${links.length - strong.length} علاقة تحتاج مراجعة، ${excludedSimilar.length} شكوى متشابهة نصيًا استُبعدت لاختلاف السياق`,
  });

  // 1) attach to an existing open issue
  const byIssue = new Map<string, CandidateMatch[]>();
  for (const m of strong) if (m.issueId) byIssue.set(m.issueId, [...(byIssue.get(m.issueId) ?? []), m]);
  const openIssues = new Set(issues.filter((i) => i.status !== 'resolved').map((i) => i.id));
  const bestIssue = [...byIssue.entries()]
    .filter(([id, ms]) => openIssues.has(id) && (ms.length >= 2 || ms[0].score >= 0.74))
    .sort((a, b) => b[1].reduce((s, m) => s + m.score, 0) - a[1].reduce((s, m) => s + m.score, 0))[0];
  if (bestIssue) {
    steps.push({ stage: 'decision', message: `ربط الشكوى بالمشكلة القائمة ${bestIssue[0]} بناءً على ${bestIssue[1].length} علاقات قوية` });
    return done('attach', { issueId: bestIssue[0] });
  }

  // 2) form a new cluster with unassigned complaints (expanded transitively
  //    through strong links among free complaints in a ±12h window)
  const freeIds = strong.filter((m) => !m.issueId).map((m) => m.complaintId);
  if (freeIds.length + 1 >= minClusterSize - 1) {
    const byId = new Map(complaints.map((c) => [c.id, c]));
    const score = (a: string, b: string) => {
      const k = pairId(a, b);
      if (rejected.has(k)) return 0;
      if (!pairScores.has(k)) pairScores.set(k, scorePair(byId.get(a)!, byId.get(b)!, ctx));
      return pairScores.get(k)!.score;
    };
    const t0 = Date.parse(target.createdAt);
    const pool = complaints.filter(
      (c) => c.id !== target.id && !c.issueId && Math.abs(Date.parse(c.createdAt) - t0) <= 12 * 3_600_000,
    );
    const members = new Set([target.id, ...freeIds]);
    let grew = true;
    while (grew) {
      grew = false;
      for (const c of pool) {
        if (members.has(c.id)) continue;
        if ([...members].some((m) => score(m, c.id) >= linkThreshold)) {
          members.add(c.id);
          grew = true;
        }
      }
    }
    const clusters = clusterComplaints([...members], score, linkThreshold, reviewThreshold);
    const mine = clusters.find((c) => c.includes(target.id));
    if (mine && mine.length >= minClusterSize) {
      steps.push({ stage: 'cluster', message: `تجميع ${mine.length} شكاوى مترابطة من ${new Set(mine.map((id) => byId.get(id)!.category)).size} تصنيفات في مجموعة واحدة` });
      steps.push({ stage: 'decision', message: 'اقتراح إنشاء مشكلة تشغيلية مشتركة جديدة' });
      return done('new_issue', { clusterIds: mine });
    }
  }

  if (links.length) {
    steps.push({ stage: 'decision', message: 'الأدلة غير كافية للربط التلقائي — عرض العلاقات المحتملة للمراجعة البشرية' });
    return done('review', {});
  }
  steps.push({ stage: 'decision', message: 'لا توجد أدلة كافية على ارتباط تشغيلي — تبقى الشكوى مستقلة' });
  return done('standalone', {});

  function done(decision: AnalysisDecision, extra: Partial<AnalysisOutcome>): AnalysisOutcome {
    return {
      complaintId: target.id,
      decision,
      links,
      excludedSimilar,
      steps,
      concepts: profile.concepts,
      signals: profile.signals,
      embedder: { id: ctx.embedder.id, label: ctx.embedder.label, neural: ctx.embedder.neural },
      pairScores,
      ...extra,
    };
  }
}

/** Batch analysis of a corpus (used to bootstrap the seed state and in evaluation). */
export function analyzeCorpus(complaints: Complaint[], ctx: EngineContext) {
  const scores = new Map<string, PairScore>();
  for (let i = 0; i < complaints.length; i++)
    for (let j = i + 1; j < complaints.length; j++)
      scores.set(pairId(complaints[i].id, complaints[j].id), scorePair(complaints[i], complaints[j], ctx));
  const score = (a: string, b: string) => scores.get(pairId(a, b))?.score ?? 0;
  const clusters = clusterComplaints(
    complaints.map((c) => c.id),
    score,
    ctx.settings.linkThreshold,
    ctx.settings.reviewThreshold,
  ).filter((c) => c.length >= ctx.settings.minClusterSize);
  return { scores, clusters, score };
}

export function averageClusterScore(ids: string[], score: (a: string, b: string) => number) {
  let s = 0;
  let n = 0;
  for (let i = 0; i < ids.length; i++)
    for (let j = i + 1; j < ids.length; j++) {
      s += score(ids[i], ids[j]);
      n++;
    }
  return n ? s / n : 0;
}
