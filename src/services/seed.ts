/**
 * Builds the deterministic initial state of the prototype:
 * synthetic CRM complaints → batch analysis by the real engine → issues,
 * relationships and recommendations, then a scripted "history" (statuses,
 * approvals, interventions) so every screen has meaningful content.
 * Calling it twice returns identical data (seeded PRNG, fixed clock).
 */
import type { AppState, Complaint, ComplaintStatus, IssueStatus, OperationalIssue, Priority, RecommendationStatus } from '@/types/domain';
import { CATEGORIES } from '@/config/taxonomy';
import { buildRawComplaints, rawCreatedAt, SEED, type RawComplaint } from '@/data/seed/complaints';
import { OPERATIONAL_RECORDS } from '@/data/seed/operational';
import { analyzeCorpus } from '@/engine/analyzer';
import { DEFAULT_SETTINGS } from '@/engine/context';
import { toRelationship } from '@/engine/relationship';
import type { GroundTruthLabel } from '@/engine/evaluation';
import { createRng } from '@/utils/random';
import { addMinutes, riyadh } from '@/utils/time';
import { engineContext, materializeIssue, observedSeries } from './domain';

export const SIMULATED_NOW = riyadh('2026-05-28', '13:10');
export const STATE_VERSION = 4;

/** Scripted history per ground-truth group (what happened before the demo starts). */
const HISTORY: Record<string, { status: IssueStatus; recs: RecommendationStatus[]; interventionAfter?: number; resolvedAfter?: number }> = {
  'G-ARAFAT-MEALS': { status: 'resolved', recs: ['completed', 'completed', 'rejected'], interventionAfter: 25, resolvedAfter: 260 },
  'G-AZIZIYAH-HOUSING': { status: 'monitoring', recs: ['completed', 'completed', 'completed'], interventionAfter: 30 },
  'G-MINA-HVAC': { status: 'in_progress', recs: ['in_progress', 'approved', 'proposed'], interventionAfter: 35 },
  'G-MUZ-CLEANING': { status: 'pending_approval', recs: ['proposed', 'proposed'] },
  'G-MAKKAH-COMMS': { status: 'pending_verification', recs: ['proposed', 'info_requested'] },
  'G-JAMARAT-CROWD': { status: 'new', recs: ['proposed', 'proposed'] },
};

export function buildGroundTruth(): GroundTruthLabel[] {
  const raws = buildRawComplaints();
  const ids = complaintIdsFor(raws);
  return raws.map((r) => ({ complaintId: ids.get(r.key)!, ...r.gt }));
}

function complaintIdsFor(raws: RawComplaint[]) {
  return new Map(raws.map((r, i) => [r.key, `CRM-26-${String(i + 1).padStart(4, '0')}`]));
}

export function buildInitialState(): AppState {
  const rng = createRng(SEED);
  const raws = buildRawComplaints();
  const ids = complaintIdsFor(raws);
  const gtGroup = new Map(raws.map((r) => [ids.get(r.key)!, r.gt.group]));

  const complaints: Complaint[] = raws.map((r) => {
    const createdAt = rawCreatedAt(r);
    const urgent = /كبار|مسن|إعياء|إجهاد|إسعاف|دوار/.test(r.text);
    const priority: Priority = urgent ? 'high' : rng.chance(0.25) ? 'high' : rng.chance(0.5) ? 'medium' : 'low';
    const ageH = (Date.parse(SIMULATED_NOW) - Date.parse(createdAt)) / 3_600_000;
    const status: ComplaintStatus = r.pendingAtStart ? 'new' : ageH > 48 ? (rng.chance(0.7) ? 'resolved' : 'closed') : ageH > 12 ? 'in_progress' : 'new';
    return {
      id: ids.get(r.key)!,
      title: r.title,
      text: r.text,
      category: r.category,
      subcategory: r.subcategory,
      locationId: r.locationId,
      groupId: r.groupId,
      createdAt,
      agency: CATEGORIES[r.category].agency,
      status,
      priority,
      analysisStatus: 'pending',
      analysisLog: [{ at: createdAt, stage: 'ingest', message: 'استلام الشكوى من نظام CRM (بيانات افتراضية)' }],
      source: 'crm-seed',
    };
  });

  const state: AppState = {
    version: STATE_VERSION,
    now: SIMULATED_NOW,
    complaints,
    relationships: [],
    issues: [],
    recommendations: [],
    operational: OPERATIONAL_RECORDS,
    audit: [],
    notifications: [],
    impact: [],
    settings: { ...DEFAULT_SETTINGS },
    role: 'decision_maker',
    counters: { complaint: complaints.length, issue: 0, recommendation: 0, seq: 0 },
  };

  // --- batch analysis by the engine (queued demo complaints excluded) ---
  const ctx = engineContext(state);
  const analysed = complaints.filter((c) => !raws[complaints.indexOf(c)].pendingAtStart);
  const { scores, clusters } = analyzeCorpus(analysed, ctx);
  const byId = new Map(complaints.map((c) => [c.id, c]));
  for (const [k, s] of scores) {
    if (s.score < state.settings.reviewThreshold) continue;
    const [a, b] = k.slice(4).split('|');
    state.relationships.push(toRelationship(byId.get(a)!, byId.get(b)!, s, addMinutes(byId.get(a)!.createdAt > byId.get(b)!.createdAt ? byId.get(a)!.createdAt : byId.get(b)!.createdAt, 1)));
  }
  for (const c of analysed)
    c.analysisLog.push({ at: addMinutes(c.createdAt, 1), stage: 'decision', message: 'تحليل دفعي: مقارنة الشكوى بالشكاوى السابقة' });

  const ordered = [...clusters].sort((x, y) => {
    const fx = Math.min(...x.map((id) => Date.parse(byId.get(id)!.createdAt)));
    const fy = Math.min(...y.map((id) => Date.parse(byId.get(id)!.createdAt)));
    return fx - fy;
  });
  for (const cluster of ordered) {
    const members = cluster.map((id) => byId.get(id)!).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    // detection time: the moment the cluster reached the minimum size (+2 min processing)
    const detectedAt = addMinutes(members[Math.min(members.length, state.settings.minClusterSize) - 1].createdAt, 2);
    const issue = materializeIssue(state, cluster, ctx, detectedAt);
    issue.timeline.sort((a, b) => a.at.localeCompare(b.at));
    applyHistory(state, issue, gtGroup.get(cluster[0]) ?? '');
  }
  for (const c of analysed) {
    if (c.issueId) continue;
    const hasReview = state.relationships.some((r) => r.sourceId === c.id || r.targetId === c.id);
    c.analysisStatus = hasReview ? 'needs_review' : 'standalone';
  }
  for (const c of complaints) if (c.analysisStatus === 'pending') c.analysisLog.push({ at: c.createdAt, stage: 'queue', message: 'في قائمة انتظار التحليل' });

  state.audit.push({ id: 'AUD-0', at: SIMULATED_NOW, actor: 'decision_maker', action: 'تهيئة بيانات العرض التجريبي', entityType: 'system', entityId: 'seed', details: `${complaints.length} شكوى افتراضية` });
  state.audit.reverse();
  for (const issue of state.issues.filter((i) => i.status !== 'resolved' && i.status !== 'monitoring'))
    state.notifications.push({
      id: `NTF-seed-${issue.id}`,
      at: issue.detectedAt,
      level: issue.priority === 'critical' || issue.priority === 'high' ? 'critical' : 'warning',
      title: `${issue.id} — ${issue.title}`,
      body: `${issue.complaintIds.length} شكاوى مرتبطة. الحالة: بانتظار إجراء.`,
      link: `/issues/${issue.id}`,
      read: false,
    });
  state.notifications.sort((a, b) => b.at.localeCompare(a.at));
  return state;
}

function applyHistory(state: AppState, issue: OperationalIssue, group: string) {
  const h = HISTORY[group];
  if (!h) return;
  const recs = state.recommendations.filter((r) => r.issueId === issue.id);
  let t = addMinutes(issue.detectedAt, 8);
  const actor = 'decision_maker' as const;
  if (h.status !== 'new') {
    issue.hypotheses[0].status = h.status === 'pending_verification' ? 'proposed' : 'confirmed';
    if (h.status !== 'pending_verification')
      for (const r of state.relationships)
        if (issue.complaintIds.includes(r.sourceId) && issue.complaintIds.includes(r.targetId)) r.status = 'confirmed';
  }
  recs.forEach((r, i) => {
    const target = h.recs[i] ?? 'proposed';
    if (target === 'proposed') return;
    const steps: [RecommendationStatus, string][] =
      target === 'rejected'
        ? [['rejected', 'رفض التوصية']]
        : target === 'info_requested'
          ? [['info_requested', 'طلب معلومات إضافية']]
          : [['approved', 'اعتماد التوصية'], ...(target === 'in_progress' || target === 'completed' ? [['in_progress', 'بدء المعالجة'] as [RecommendationStatus, string]] : []), ...(target === 'completed' ? [['completed', 'تسجيل اكتمال الإجراء'] as [RecommendationStatus, string]] : [])];
    for (const [st, label] of steps) {
      t = addMinutes(t, 6);
      r.status = st;
      r.history.push({ at: t, actor, action: label, note: st === 'rejected' ? 'الموارد غير متاحة في الموقع' : st === 'info_requested' ? 'نحتاج تأكيد رقم المرشد المسجل' : undefined });
      state.audit.push({ id: `AUD-h-${r.id}-${st}`, at: t, actor, action: `${label} (محاكاة)`, entityType: 'recommendation', entityId: r.id });
    }
  });
  if (h.interventionAfter) {
    issue.interventionAt = addMinutes(issue.detectedAt, h.interventionAfter);
    issue.timeline.push({ at: issue.interventionAt, kind: 'action', label: 'بدء التدخل التشغيلي (محاكاة)' });
  }
  issue.status = h.status;
  if (h.resolvedAfter) {
    issue.resolvedAt = addMinutes(issue.detectedAt, h.resolvedAfter);
    issue.timeline.push({ at: issue.resolvedAt, kind: 'action', label: 'إغلاق المشكلة بعد تأكيد المسؤول' });
    for (const c of state.complaints) if (c.issueId === issue.id) c.status = 'resolved';
  }
  issue.timeline.sort((a, b) => a.at.localeCompare(b.at));
  if (h.status === 'resolved' || h.status === 'monitoring') {
    const until = issue.resolvedAt ? addMinutes(issue.resolvedAt, 60) : state.now;
    state.impact.push({
      issueId: issue.id,
      series: observedSeries(state, issue, until),
      outcome: 'improving',
      closureConfirmedBy: h.status === 'resolved' ? 'decision_maker' : undefined,
    });
  }
}
