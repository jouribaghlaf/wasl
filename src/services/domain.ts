/**
 * Domain service — every state transition of WASL lives here.
 *
 * Functions are pure with respect to their input: they clone the state, apply
 * the change, append an audit entry and return the new state. The browser
 * store and the Express server both call these functions, so behaviour is
 * identical with or without a backend.
 */
import type {
  AppNotification,
  AppState,
  AuditEntry,
  Complaint,
  ComplaintRelationship,
  EngineSettings,
  ImpactPoint,
  IssueStatus,
  NewComplaintInput,
  OperationalIssue,
  Recommendation,
  RecommendationStatus,
  RoleId,
} from '@/types/domain';
import { CATEGORIES, can, ISSUE_STATUSES, type Permission } from '@/config/taxonomy';
import { LOCATIONS } from '@/data/seed/locations';
import { analyzeComplaint, averageClusterScore, type AnalysisOutcome } from '@/engine/analyzer';
import { createEngineContext, type EngineContext } from '@/engine/context';
import { buildIssue } from '@/engine/issues';
import { generateRecommendations, retrieveKnowledge } from '@/engine/recommendations';
import { pairId, scorePair, toRelationship } from '@/engine/relationship';
import { addMinutes, riyadhHourKey } from '@/utils/time';
import { createRng } from '@/utils/random';
import type { SignalId } from '@/engine/concepts';

export class DomainError extends Error {
  constructor(
    message: string,
    public code: 'forbidden' | 'not_found' | 'invalid' = 'invalid',
  ) {
    super(message);
  }
}

export const clone = <T,>(v: T): T => structuredClone(v);

export function engineContext(state: AppState): EngineContext {
  return createEngineContext({ locations: LOCATIONS, operational: state.operational, settings: state.settings });
}

function require(state: AppState, p: Permission) {
  if (!can(state.role, p)) throw new DomainError('لا تملك الصلاحية لتنفيذ هذا الإجراء بالدور الحالي', 'forbidden');
}

function tick(s: AppState, minutes = 1) {
  s.now = addMinutes(s.now, minutes);
  return s.now;
}

function nextSeq(s: AppState) {
  s.counters.seq += 1;
  return s.counters.seq;
}

export function audit(s: AppState, action: string, entityType: AuditEntry['entityType'], entityId: string, details?: string) {
  s.audit.unshift({ id: `AUD-${nextSeq(s)}`, at: s.now, actor: s.role, action, entityType, entityId, details });
}

export function notify(s: AppState, n: Omit<AppNotification, 'id' | 'at' | 'read'>) {
  s.notifications.unshift({ ...n, id: `NTF-${nextSeq(s)}`, at: s.now, read: false });
}

const findIssue = (s: AppState, id: string) => {
  const i = s.issues.find((x) => x.id === id);
  if (!i) throw new DomainError(`المشكلة ${id} غير موجودة`, 'not_found');
  return i;
};
const findComplaint = (s: AppState, id: string) => {
  const c = s.complaints.find((x) => x.id === id);
  if (!c) throw new DomainError(`الشكوى ${id} غير موجودة`, 'not_found');
  return c;
};
const findRec = (s: AppState, id: string) => {
  const r = s.recommendations.find((x) => x.id === id);
  if (!r) throw new DomainError(`التوصية ${id} غير موجودة`, 'not_found');
  return r;
};

function setIssueStatus(s: AppState, issue: OperationalIssue, status: IssueStatus, reason: string) {
  if (issue.status === status) return;
  const from = ISSUE_STATUSES[issue.status].label;
  issue.status = status;
  issue.timeline.push({ at: s.now, kind: 'action', label: `تغيير الحالة: ${from} ← ${ISSUE_STATUSES[status].label} (${reason})` });
  audit(s, 'تحديث حالة المشكلة', 'issue', issue.id, `${from} ← ${ISSUE_STATUSES[status].label}: ${reason}`);
}

/* ================================================================== */
/* Complaints                                                          */
/* ================================================================== */

export function nextComplaintId(s: AppState) {
  s.counters.complaint += 1;
  return `CRM-26-${String(s.counters.complaint).padStart(4, '0')}`;
}

export function addComplaint(state: AppState, input: NewComplaintInput): { state: AppState; complaint: Complaint } {
  require(state, 'complaint.create');
  if (!LOCATIONS.some((l) => l.id === input.locationId)) throw new DomainError('الموقع غير معروف');
  if (!CATEGORIES[input.category]) throw new DomainError('التصنيف غير معروف');
  const s = clone(state);
  tick(s);
  const complaint: Complaint = {
    id: nextComplaintId(s),
    title: input.title.trim(),
    text: input.text.trim(),
    category: input.category,
    subcategory: input.subcategory || CATEGORIES[input.category].subcategories[0],
    locationId: input.locationId,
    groupId: input.groupId?.trim() || undefined,
    createdAt: input.createdAt,
    agency: input.agency || CATEGORIES[input.category].agency,
    status: 'new',
    priority: input.priority ?? 'medium',
    analysisStatus: 'pending',
    analysisLog: [{ at: s.now, stage: 'ingest', message: 'استلام الشكوى من نظام CRM (محاكاة) والتحقق من صحة الحقول' }],
    source: 'crm-simulated',
  };
  s.complaints.push(complaint);
  audit(s, 'تسجيل شكوى جديدة من CRM (محاكاة)', 'complaint', complaint.id, complaint.title);
  return { state: s, complaint };
}

export function updateComplaint(
  state: AppState,
  id: string,
  patch: Partial<Pick<Complaint, 'title' | 'text' | 'category' | 'subcategory' | 'locationId' | 'groupId' | 'priority' | 'status' | 'agency'>>,
) {
  require(state, 'complaint.edit');
  const s = clone(state);
  const c = findComplaint(s, id);
  const changed = Object.keys(patch).filter((k) => (patch as Record<string, unknown>)[k] !== (c as unknown as Record<string, unknown>)[k]);
  Object.assign(c, patch);
  tick(s);
  audit(s, 'تعديل بيانات الشكوى', 'complaint', id, changed.length ? `الحقول: ${changed.join('، ')}` : 'دون تغيير');
  return s;
}

/* ================================================================== */
/* Analysis                                                            */
/* ================================================================== */

/** Create an issue from a cluster, generate hypotheses and recommendations. */
export function materializeIssue(s: AppState, clusterIds: string[], ctx: EngineContext, detectedAt: string): OperationalIssue {
  const byId = new Map(s.complaints.map((c) => [c.id, c]));
  const members = clusterIds.map((id) => byId.get(id)!).filter(Boolean);
  const score = (a: string, b: string) => scorePair(byId.get(a)!, byId.get(b)!, ctx).score;
  s.counters.issue += 1;
  const id = `ISS-${String(s.counters.issue).padStart(3, '0')}`;
  const issue = buildIssue({ id, cluster: members, all: s.complaints, avgScore: averageClusterScore(clusterIds, score), ctx, detectedAt });
  issue.timeline.push({ at: detectedAt, kind: 'system', label: 'اكتشاف المشكلة المشتركة بواسطة محرك وَصْل' });
  s.issues.push(issue);
  for (const c of members) {
    c.issueId = id;
    c.analysisStatus = 'linked';
  }
  // relationships inside the cluster
  for (let i = 0; i < members.length; i++)
    for (let j = i + 1; j < members.length; j++) {
      const k = pairId(members[i].id, members[j].id);
      const ps = scorePair(members[i], members[j], ctx);
      const existing = s.relationships.find((r) => r.id === k);
      if (existing) Object.assign(existing, { score: ps.score, band: ps.band ?? 'weak', factors: ps.factors, evidence: ps.evidence });
      else if (ps.score >= ctx.settings.reviewThreshold) s.relationships.push(toRelationship(members[i], members[j], ps, detectedAt));
    }
  // recommendations (RAG over the knowledge base)
  const concepts = [...new Set(members.flatMap((c) => ctx.profile(c).concepts))];
  const signals = [...new Set(members.flatMap((c) => ctx.profile(c).signals))];
  const root = issue.rootSignal as SignalId;
  const retrieved = retrieveKnowledge(concepts, signals, root, issue.categories);
  const recs = generateRecommendations(
    issue,
    retrieved,
    { location: LOCATIONS.find((l) => l.id === issue.locationId)?.name ?? '', group: issue.groupId ?? '' },
    () => {
      s.counters.recommendation += 1;
      return `REC-${String(s.counters.recommendation).padStart(3, '0')}`;
    },
  );
  s.recommendations.push(...recs);
  return issue;
}

export interface AnalysisReport {
  outcome: Omit<AnalysisOutcome, 'pairScores'>;
  issueId?: string;
  createdIssue: boolean;
}

export function runAnalysis(state: AppState, complaintId: string): { state: AppState; report: AnalysisReport } {
  require(state, 'complaint.analyze');
  const s = clone(state);
  const ctx = engineContext(s);
  const target = findComplaint(s, complaintId);
  const outcome = analyzeComplaint(target, s.complaints, s.issues, s.relationships, ctx);
  const at = tick(s);
  target.analysisLog.push(...outcome.steps.map((st) => ({ at, stage: st.stage, message: st.message })));

  // persist relationship candidates (≥ review threshold)
  for (const m of outcome.links) {
    const other = findComplaint(s, m.complaintId);
    const k = pairId(target.id, other.id);
    const existing = s.relationships.find((r) => r.id === k);
    if (existing) {
      if (existing.status !== 'rejected') Object.assign(existing, { score: m.score, band: m.band ?? 'weak', factors: m.factors, evidence: m.evidence });
    } else {
      s.relationships.push(toRelationship(target, other, outcome.pairScores.get(k)!, at));
    }
  }

  let issueId: string | undefined;
  let createdIssue = false;
  if (outcome.decision === 'attach' && outcome.issueId) {
    const issue = findIssue(s, outcome.issueId);
    issueId = issue.id;
    target.issueId = issue.id;
    target.analysisStatus = 'linked';
    issue.complaintIds.push(target.id);
    if (!issue.categories.includes(target.category)) {
      issue.categories.push(target.category);
      issue.services.push(CATEGORIES[target.category].service);
      if (!issue.agencies.includes(CATEGORIES[target.category].agency)) issue.agencies.push(CATEGORIES[target.category].agency);
    }
    if (target.createdAt > issue.windowEnd) issue.windowEnd = target.createdAt;
    issue.timeline.push({ at: target.createdAt, kind: 'complaint', label: `${target.id}: ${target.title}`, refId: target.id });
    issue.timeline.sort((a, b) => a.at.localeCompare(b.at));
    if (issue.interventionAt && target.createdAt > issue.interventionAt) {
      notify(s, {
        level: 'warning',
        title: `شكوى جديدة بعد التدخل — ${issue.id}`,
        body: 'وردت شكوى مرتبطة بعد بدء المعالجة. قد يلزم إعادة تقييم التوصيات.',
        link: `/issues/${issue.id}`,
      });
    }
    audit(s, 'ربط شكوى بمشكلة قائمة (مقترح من المحرك)', 'complaint', target.id, issue.id);
  } else if (outcome.decision === 'new_issue' && outcome.clusterIds) {
    // members that were still queued get their own analysis entry
    for (const id of outcome.clusterIds) {
      const c = findComplaint(s, id);
      if (c.id !== target.id && c.analysisStatus === 'pending')
        c.analysisLog.push({ at, stage: 'cluster', message: `أعيد تحليلها بعد ورود الشكوى ${target.id} وضُمت إلى مجموعة مترابطة` });
    }
    const issue = materializeIssue(s, outcome.clusterIds, ctx, at);
    issueId = issue.id;
    createdIssue = true;
    notify(s, {
      level: issue.priority === 'critical' || issue.priority === 'high' ? 'critical' : 'warning',
      title: `مشكلة تشغيلية مشتركة محتملة — ${issue.id}`,
      body: `${issue.title}: ${issue.complaintIds.length} شكاوى من ${issue.categories.length} تصنيفات.`,
      link: `/issues/${issue.id}`,
    });
    audit(s, 'اكتشاف مشكلة تشغيلية مشتركة', 'issue', issue.id, `${issue.complaintIds.length} شكاوى`);
  } else if (outcome.decision === 'review') {
    target.analysisStatus = 'needs_review';
    audit(s, 'إحالة الشكوى للمراجعة البشرية', 'complaint', target.id, `${outcome.links.length} علاقات محتملة`);
  } else {
    target.analysisStatus = 'standalone';
    audit(s, 'إبقاء الشكوى مستقلة', 'complaint', target.id, 'لا توجد أدلة كافية');
  }
  const { pairScores: _omit, ...rest } = outcome;
  void _omit;
  return { state: s, report: { outcome: rest, issueId, createdIssue } };
}

/* ================================================================== */
/* Relationships                                                       */
/* ================================================================== */

export function reviewRelationship(state: AppState, relId: string, decision: 'confirmed' | 'rejected' | 'suggested') {
  require(state, 'relationship.review');
  const s = clone(state);
  const r = s.relationships.find((x) => x.id === relId);
  if (!r) throw new DomainError('العلاقة غير موجودة', 'not_found');
  r.status = decision;
  tick(s);
  audit(s, decision === 'confirmed' ? 'تأكيد علاقة بين شكويين' : decision === 'rejected' ? 'رفض علاقة بين شكويين' : 'إعادة العلاقة إلى مقترحة', 'relationship', relId);
  return s;
}

/** Relationship between two specific complaints, computed on demand if not stored. */
export function explainPair(state: AppState, a: string, b: string): ComplaintRelationship {
  const stored = state.relationships.find((r) => r.id === pairId(a, b));
  if (stored) return stored;
  const ctx = engineContext(state);
  const ca = findComplaint(state, a);
  const cb = findComplaint(state, b);
  return toRelationship(ca, cb, scorePair(ca, cb, ctx), state.now);
}

/* ================================================================== */
/* Issues                                                              */
/* ================================================================== */

export function confirmHypothesis(state: AppState, issueId: string, hypId: string) {
  require(state, 'issue.edit');
  const s = clone(state);
  const issue = findIssue(s, issueId);
  const h = issue.hypotheses.find((x) => x.id === hypId);
  if (!h) throw new DomainError('السبب المحتمل غير موجود', 'not_found');
  tick(s);
  h.status = 'confirmed';
  for (const other of issue.hypotheses) if (other.id !== hypId && other.status === 'confirmed') other.status = 'proposed';
  audit(s, 'تأكيد السبب المحتمل بعد التحقق', 'issue', issueId, h.statement);
  // confirmed links inside the issue
  for (const r of s.relationships)
    if (issue.complaintIds.includes(r.sourceId) && issue.complaintIds.includes(r.targetId) && r.status === 'suggested') r.status = 'confirmed';
  if (['new', 'pending_verification', 'confirmed'].includes(issue.status)) {
    setIssueStatus(s, issue, 'confirmed', 'تم التحقق من السبب');
    if (s.recommendations.some((r) => r.issueId === issueId && r.status === 'proposed'))
      setIssueStatus(s, issue, 'pending_approval', 'توصيات بانتظار الاعتماد');
  }
  return s;
}

export function rejectHypothesis(state: AppState, issueId: string, hypId: string, note?: string) {
  require(state, 'issue.edit');
  const s = clone(state);
  const issue = findIssue(s, issueId);
  const h = issue.hypotheses.find((x) => x.id === hypId);
  if (!h) throw new DomainError('السبب المحتمل غير موجود', 'not_found');
  tick(s);
  h.status = 'rejected';
  audit(s, 'رفض السبب المحتمل', 'issue', issueId, `${h.statement}${note ? ` — ${note}` : ''}`);
  if (h.isPrimary && issue.status === 'new') setIssueStatus(s, issue, 'pending_verification', 'رُفض السبب الأساسي ويلزم تحقق إضافي');
  return s;
}

export function editIssue(state: AppState, issueId: string, patch: Partial<Pick<OperationalIssue, 'title' | 'description' | 'priority'>>) {
  require(state, 'issue.edit');
  const s = clone(state);
  const issue = findIssue(s, issueId);
  Object.assign(issue, patch);
  tick(s);
  audit(s, 'تعديل وصف المشكلة', 'issue', issueId, Object.keys(patch).join('، '));
  return s;
}

export function removeComplaintFromIssue(state: AppState, issueId: string, complaintId: string) {
  require(state, 'issue.edit');
  const s = clone(state);
  const issue = findIssue(s, issueId);
  const c = findComplaint(s, complaintId);
  if (!issue.complaintIds.includes(complaintId)) throw new DomainError('الشكوى غير مرتبطة بهذه المشكلة');
  if (issue.complaintIds.length <= 2) throw new DomainError('لا يمكن أن تقل المشكلة عن شكويين مرتبطتين');
  tick(s);
  issue.complaintIds = issue.complaintIds.filter((x) => x !== complaintId);
  issue.categories = [...new Set(issue.complaintIds.map((id) => findComplaint(s, id).category))];
  issue.services = issue.categories.map((k) => CATEGORIES[k].service);
  c.issueId = undefined;
  c.analysisStatus = 'needs_review';
  for (const r of s.relationships)
    if ((r.sourceId === complaintId || r.targetId === complaintId) && issue.complaintIds.includes(r.sourceId === complaintId ? r.targetId : r.sourceId))
      r.status = 'rejected';
  issue.timeline.push({ at: s.now, kind: 'action', label: `إزالة الشكوى ${complaintId} لعدم ارتباطها` });
  audit(s, 'إزالة شكوى غير مرتبطة من المشكلة', 'issue', issueId, complaintId);
  return s;
}

export function addComplaintToIssue(state: AppState, issueId: string, complaintId: string) {
  require(state, 'issue.edit');
  const s = clone(state);
  const issue = findIssue(s, issueId);
  const c = findComplaint(s, complaintId);
  if (c.issueId && c.issueId !== issueId) {
    const prev = findIssue(s, c.issueId);
    prev.complaintIds = prev.complaintIds.filter((x) => x !== complaintId);
  }
  if (issue.complaintIds.includes(complaintId)) throw new DomainError('الشكوى مرتبطة بالمشكلة مسبقًا');
  tick(s);
  issue.complaintIds.push(complaintId);
  if (!issue.categories.includes(c.category)) {
    issue.categories.push(c.category);
    issue.services.push(CATEGORIES[c.category].service);
  }
  c.issueId = issueId;
  c.analysisStatus = 'linked';
  const ctx = engineContext(s);
  for (const otherId of issue.complaintIds) {
    if (otherId === complaintId) continue;
    const k = pairId(complaintId, otherId);
    const other = findComplaint(s, otherId);
    const existing = s.relationships.find((r) => r.id === k);
    if (existing) existing.status = 'confirmed';
    else s.relationships.push({ ...toRelationship(c, other, scorePair(c, other, ctx), s.now), status: 'confirmed' });
  }
  issue.timeline.push({ at: s.now, kind: 'action', label: `إضافة الشكوى ${complaintId} يدويًا` });
  audit(s, 'إضافة شكوى مرتبطة يدويًا', 'issue', issueId, complaintId);
  return s;
}

export function requestIssueInfo(state: AppState, issueId: string, text: string) {
  require(state, 'issue.edit');
  const s = clone(state);
  const issue = findIssue(s, issueId);
  tick(s);
  issue.infoRequests.push({ at: s.now, text });
  issue.timeline.push({ at: s.now, kind: 'action', label: `طلب معلومات إضافية: ${text}` });
  audit(s, 'طلب معلومات إضافية (محاكاة — لا يُرسل لجهة خارجية)', 'issue', issueId, text);
  if (issue.status === 'new') setIssueStatus(s, issue, 'pending_verification', 'بانتظار معلومات للتحقق');
  return s;
}

export function assignIssue(state: AppState, issueId: string, agency: string) {
  require(state, 'issue.assign');
  const s = clone(state);
  const issue = findIssue(s, issueId);
  tick(s);
  issue.assignedTo = agency;
  issue.timeline.push({ at: s.now, kind: 'action', label: `إسناد المشكلة إلى ${agency}` });
  audit(s, 'إسناد المشكلة إلى جهة مختصة (محاكاة)', 'issue', issueId, agency);
  return s;
}

export function closeIssue(state: AppState, issueId: string) {
  require(state, 'issue.close');
  const s = clone(state);
  const issue = findIssue(s, issueId);
  if (issue.status !== 'monitoring') throw new DomainError('لا يمكن الإغلاق قبل تنفيذ الإجراءات ومتابعة الأثر');
  const impact = s.impact.find((i) => i.issueId === issueId);
  if (impact?.outcome === 'persisting') throw new DomainError('ما زالت الشكاوى مستمرة — يلزم إعادة تقييم المشكلة قبل الإغلاق');
  tick(s);
  issue.resolvedAt = s.now;
  if (impact) impact.closureConfirmedBy = s.role;
  setIssueStatus(s, issue, 'resolved', 'تأكيد المسؤول بعد متابعة الأثر');
  for (const c of s.complaints) if (c.issueId === issueId && c.status !== 'closed') c.status = 'resolved';
  notify(s, { level: 'success', title: `تمت معالجة ${issueId}`, body: issue.title, link: `/issues/${issueId}` });
  return s;
}

export function reassessIssue(state: AppState, issueId: string) {
  require(state, 'issue.edit');
  const s = clone(state);
  const issue = findIssue(s, issueId);
  tick(s);
  setIssueStatus(s, issue, 'pending_verification', 'إعادة تقييم بسبب استمرار الشكاوى');
  for (const h of issue.hypotheses) if (h.status === 'confirmed') h.status = 'proposed';
  return s;
}

/* ================================================================== */
/* Recommendations                                                     */
/* ================================================================== */

function recAction(s: AppState, r: Recommendation, status: RecommendationStatus, action: string, note?: string) {
  r.status = status;
  r.history.push({ at: s.now, actor: s.role, action, note });
  audit(s, `${action} (محاكاة)`, 'recommendation', r.id, note ?? r.title);
}

export function decideRecommendation(state: AppState, recId: string, decision: 'approve' | 'reject', note?: string) {
  require(state, 'recommendation.decide');
  const s = clone(state);
  const r = findRec(s, recId);
  const issue = findIssue(s, r.issueId);
  if (['completed', 'in_progress'].includes(r.status)) throw new DomainError('لا يمكن تغيير قرار توصية بدأ تنفيذها');
  tick(s);
  if (decision === 'approve') {
    recAction(s, r, 'approved', 'اعتماد التوصية', note);
    if (['new', 'pending_verification', 'confirmed', 'pending_approval'].includes(issue.status))
      setIssueStatus(s, issue, 'in_progress', `اعتماد التوصية ${r.id}`);
  } else {
    if (!note?.trim()) throw new DomainError('يرجى توضيح سبب الرفض');
    recAction(s, r, 'rejected', 'رفض التوصية', note);
  }
  return s;
}

export function editRecommendation(state: AppState, recId: string, patch: Partial<Pick<Recommendation, 'title' | 'description' | 'agency' | 'priority' | 'expectedOutcome'>>) {
  require(state, 'recommendation.edit');
  const s = clone(state);
  const r = findRec(s, recId);
  Object.assign(r, patch);
  tick(s);
  r.history.push({ at: s.now, actor: s.role, action: 'تعديل التوصية' });
  audit(s, 'تعديل التوصية', 'recommendation', recId, Object.keys(patch).join('، '));
  return s;
}

export function requestRecommendationInfo(state: AppState, recId: string, note: string) {
  require(state, 'recommendation.edit');
  const s = clone(state);
  const r = findRec(s, recId);
  tick(s);
  recAction(s, r, 'info_requested', 'طلب معلومات إضافية', note);
  return s;
}

export function assignRecommendation(state: AppState, recId: string, assignee: string) {
  require(state, 'recommendation.execute');
  const s = clone(state);
  const r = findRec(s, recId);
  if (!['approved', 'assigned', 'info_requested'].includes(r.status)) throw new DomainError('يجب اعتماد التوصية قبل إسنادها');
  tick(s);
  r.assignee = assignee;
  recAction(s, r, 'assigned', 'إسناد الإجراء', assignee);
  return s;
}

export function startRecommendation(state: AppState, recId: string) {
  require(state, 'recommendation.execute');
  const s = clone(state);
  const r = findRec(s, recId);
  if (!['approved', 'assigned'].includes(r.status)) throw new DomainError('يجب اعتماد التوصية قبل بدء المعالجة');
  const issue = findIssue(s, r.issueId);
  tick(s);
  recAction(s, r, 'in_progress', 'بدء المعالجة');
  if (!issue.interventionAt) {
    issue.interventionAt = s.now;
    issue.timeline.push({ at: s.now, kind: 'action', label: 'بدء التدخل التشغيلي (محاكاة)' });
  }
  if (issue.status !== 'in_progress') setIssueStatus(s, issue, 'in_progress', 'بدء تنفيذ الإجراءات');
  return s;
}

export function completeRecommendation(state: AppState, recId: string, scenario: 'improving' | 'persisting' = 'improving') {
  require(state, 'recommendation.execute');
  const s = clone(state);
  const r = findRec(s, recId);
  if (r.status !== 'in_progress') throw new DomainError('يجب بدء المعالجة قبل تسجيل الاكتمال');
  const issue = findIssue(s, r.issueId);
  tick(s, 20);
  recAction(s, r, 'completed', 'تسجيل اكتمال الإجراء');
  const open = s.recommendations.filter((x) => x.issueId === issue.id && ['approved', 'assigned', 'in_progress'].includes(x.status));
  if (!open.length) {
    setIssueStatus(s, issue, 'monitoring', 'اكتملت الإجراءات المعتمدة — متابعة الأثر');
    simulateImpactInternal(s, issue, scenario);
  }
  return s;
}

/* ================================================================== */
/* Impact monitoring                                                   */
/* ================================================================== */

/**
 * Observed hourly counts for an issue (from complaints actually linked), windowed
 * around the activity: up to 36 h before the end, ending 2 h after the later of
 * the last linked complaint and the intervention (never after `until`).
 */
export function observedSeries(s: AppState, issue: OperationalIssue, until: string): ImpactPoint[] {
  const linked = s.complaints.filter((c) => c.issueId === issue.id);
  const last = linked.reduce((a, c) => (c.createdAt > a ? c.createdAt : a), issue.firstComplaintAt);
  const anchor = issue.interventionAt && issue.interventionAt > last ? issue.interventionAt : last;
  const endCandidate = addMinutes(anchor, 120);
  const end = endCandidate < until ? endCandidate : until;
  const earliest = addMinutes(issue.firstComplaintAt, -60);
  const windowStart = addMinutes(end, -36 * 60);
  const start = earliest > windowStart ? earliest : windowStart;
  const buckets = new Map<string, number>();
  for (let t = start; t <= end; t = addMinutes(t, 60)) buckets.set(riyadhHourKey(t), 0);
  for (const c of linked) {
    const k = riyadhHourKey(c.createdAt);
    if (buckets.has(k)) buckets.set(k, buckets.get(k)! + 1);
  }
  return [...buckets.entries()].map(([k, count]) => ({ at: new Date(`${k}:00:00+03:00`).toISOString(), count, simulated: false }));
}

function simulateImpactInternal(s: AppState, issue: OperationalIssue, scenario: 'improving' | 'persisting') {
  const observed = observedSeries(s, issue, s.now);
  const rng = createRng(issue.id.split('').reduce((a, ch) => a + ch.charCodeAt(0), 0));
  const peak = Math.max(1, ...observed.map((p) => p.count));
  const lastObserved = observed.length ? observed[observed.length - 1].at : s.now;
  const projected: ImpactPoint[] = [];
  for (let h = 1; h <= 6; h++) {
    const base = scenario === 'improving' ? peak * Math.exp(-h / 1.4) : peak * (0.85 + rng.next() * 0.4);
    projected.push({ at: addMinutes(lastObserved, h * 60), count: Math.max(0, Math.round(base - (scenario === 'improving' ? rng.next() * 0.6 : 0))), simulated: true });
  }
  const rec = s.impact.find((i) => i.issueId === issue.id);
  const series = [...observed, ...projected];
  if (rec) Object.assign(rec, { series, outcome: scenario });
  else s.impact.push({ issueId: issue.id, series, outcome: scenario });
  if (scenario === 'persisting')
    notify(s, {
      level: 'critical',
      title: `استمرار الشكاوى بعد التدخل — ${issue.id}`,
      body: 'تشير المتابعة (محاكاة) إلى استمرار الشكاوى. يوصى بإعادة تقييم المشكلة والتوصيات.',
      link: `/monitoring?issue=${issue.id}`,
    });
  audit(s, 'محاكاة أثر التدخل', 'issue', issue.id, scenario === 'improving' ? 'انخفاض الشكاوى' : 'استمرار الشكاوى');
}

export function simulateImpact(state: AppState, issueId: string, scenario: 'improving' | 'persisting') {
  require(state, 'recommendation.execute');
  const s = clone(state);
  const issue = findIssue(s, issueId);
  if (!issue.interventionAt) throw new DomainError('لم يبدأ التدخل بعد لهذه المشكلة');
  tick(s);
  simulateImpactInternal(s, issue, scenario);
  return s;
}

/* ================================================================== */
/* Session                                                             */
/* ================================================================== */

export function setRole(state: AppState, role: RoleId) {
  const s = clone(state);
  s.role = role;
  audit(s, 'تبديل الدور التجريبي', 'system', role);
  return s;
}

export function updateSettings(state: AppState, patch: Partial<EngineSettings>) {
  require(state, 'settings.manage');
  const s = clone(state);
  s.settings = { ...s.settings, ...patch };
  audit(s, 'تحديث إعدادات المحرك', 'system', 'settings', Object.keys(patch).join('، '));
  return s;
}

export function markNotificationsRead(state: AppState, ids?: string[]) {
  const s = clone(state);
  for (const n of s.notifications) if (!ids || ids.includes(n.id)) n.read = true;
  return s;
}
