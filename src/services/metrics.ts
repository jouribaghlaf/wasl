/**
 * KPI and chart computations. Every number shown in the UI is derived here
 * from the current state — nothing is hard-coded in components.
 */
import type { AppState, CategoryId, Complaint, IssueStatus, OperationalIssue, Priority } from '@/types/domain';
import { CATEGORIES, CATEGORY_IDS, PRIORITIES } from '@/config/taxonomy';
import { LOCATIONS } from '@/data/seed/locations';
import { minutesBetween, riyadhDayKey, riyadhHourKey } from '@/utils/time';

export interface Filters {
  period: 'all' | '24h' | '72h';
  area: 'all' | 'mina' | 'arafat' | 'muzdalifah' | 'makkah';
  category: 'all' | CategoryId;
  priority: 'all' | Priority;
  status: 'all' | IssueStatus;
}
export const DEFAULT_FILTERS: Filters = { period: 'all', area: 'all', category: 'all', priority: 'all', status: 'all' };

const areaOf = new Map(LOCATIONS.map((l) => [l.id, l.area]));

export function filterComplaints(s: AppState, f: Filters): Complaint[] {
  const nowT = Date.parse(s.now);
  const horizon = f.period === '24h' ? 24 : f.period === '72h' ? 72 : Infinity;
  return s.complaints.filter(
    (c) =>
      (nowT - Date.parse(c.createdAt)) / 3_600_000 <= horizon &&
      (f.area === 'all' || areaOf.get(c.locationId) === f.area) &&
      (f.category === 'all' || c.category === f.category) &&
      (f.priority === 'all' || c.priority === f.priority) &&
      (f.status === 'all' || (c.issueId && s.issues.find((i) => i.id === c.issueId)?.status === f.status)),
  );
}

export function filterIssues(s: AppState, f: Filters): OperationalIssue[] {
  const nowT = Date.parse(s.now);
  const horizon = f.period === '24h' ? 24 : f.period === '72h' ? 72 : Infinity;
  return s.issues.filter(
    (i) =>
      (nowT - Date.parse(i.windowEnd)) / 3_600_000 <= horizon &&
      (f.area === 'all' || areaOf.get(i.locationId) === f.area) &&
      (f.category === 'all' || i.categories.includes(f.category)) &&
      (f.priority === 'all' || i.priority === f.priority) &&
      (f.status === 'all' || i.status === f.status),
  );
}

const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN);

export function computeKpis(s: AppState, f: Filters = DEFAULT_FILTERS) {
  const complaints = filterComplaints(s, f);
  const issues = filterIssues(s, f);
  const linked = complaints.filter((c) => c.issueId);
  const recIssueIds = new Set(issues.map((i) => i.id));
  return {
    totalComplaints: complaints.length,
    linkedComplaints: linked.length,
    unlinkedComplaints: complaints.length - linked.length,
    needsReview: complaints.filter((c) => c.analysisStatus === 'needs_review').length,
    pendingAnalysis: complaints.filter((c) => c.analysisStatus === 'pending').length,
    issuesDetected: issues.length,
    highPriorityIssues: issues.filter((i) => PRIORITIES[i.priority].rank >= 3 && i.status !== 'resolved').length,
    inProgressIssues: issues.filter((i) => i.status === 'in_progress').length,
    resolvedIssues: issues.filter((i) => i.status === 'resolved').length,
    mttdMinutes: avg(issues.map((i) => minutesBetween(i.firstComplaintAt, i.detectedAt))),
    pendingRecommendations: s.recommendations.filter((r) => recIssueIds.has(r.issueId) && (r.status === 'proposed' || r.status === 'info_requested')).length,
  };
}

export function chartData(s: AppState, f: Filters = DEFAULT_FILTERS) {
  const complaints = filterComplaints(s, f);
  const issues = filterIssues(s, f);
  const hourly = f.period === '24h';
  const keyOf = (iso: string) => (hourly ? riyadhHourKey(iso) : riyadhDayKey(iso));
  const label = (k: string) => (hourly ? `${k.slice(11, 13)}:00` : `${Number(k.slice(8, 10))} مايو`);

  const timeline = new Map<string, { total: number; linked: number }>();
  for (const c of [...complaints].sort((a, b) => a.createdAt.localeCompare(b.createdAt))) {
    const k = keyOf(c.createdAt);
    const e = timeline.get(k) ?? { total: 0, linked: 0 };
    e.total++;
    if (c.issueId) e.linked++;
    timeline.set(k, e);
  }
  const issuesOverTime = new Map<string, number>();
  for (const i of [...issues].sort((a, b) => a.detectedAt.localeCompare(b.detectedAt))) {
    const k = keyOf(i.detectedAt);
    issuesOverTime.set(k, (issuesOverTime.get(k) ?? 0) + 1);
  }
  const services = new Map<string, { service: string; issues: number; complaints: number }>();
  for (const i of issues)
    for (const cat of i.categories) {
      const e = services.get(cat) ?? { service: CATEGORIES[cat].label, issues: 0, complaints: 0 };
      e.issues++;
      e.complaints += complaints.filter((c) => c.issueId === i.id && c.category === cat).length;
      services.set(cat, e);
    }
  return {
    complaintsOverTime: [...timeline.entries()].map(([k, v]) => ({ key: k, label: label(k), ...v, standalone: v.total - v.linked })),
    byCategory: CATEGORY_IDS.map((cat) => ({
      id: cat,
      name: CATEGORIES[cat].label,
      value: complaints.filter((c) => c.category === cat).length,
      color: CATEGORIES[cat].color,
    })).filter((d) => d.value > 0),
    issuesByPriority: (Object.keys(PRIORITIES) as Priority[]).map((p) => ({
      id: p,
      name: PRIORITIES[p].label,
      value: issues.filter((i) => i.priority === p).length,
    })),
    linkedVsStandalone: [
      { name: 'مرتبطة بمشكلات مشتركة', value: complaints.filter((c) => c.issueId).length, color: '#4F2A84' },
      { name: 'تحتاج مراجعة', value: complaints.filter((c) => !c.issueId && c.analysisStatus === 'needs_review').length, color: '#D97706' },
      { name: 'مستقلة', value: complaints.filter((c) => !c.issueId && c.analysisStatus === 'standalone').length, color: '#A8A2B8' },
      { name: 'بانتظار التحليل', value: complaints.filter((c) => c.analysisStatus === 'pending').length, color: '#D9D4E4' },
    ].filter((d) => d.value > 0),
    topServices: [...services.values()].sort((a, b) => b.issues - a.issues || b.complaints - a.complaints).slice(0, 6),
    issuesOverTime: [...issuesOverTime.entries()].map(([k, v]) => ({ key: k, label: label(k), issues: v })),
  };
}

/** Performance indicators measured on the demo data (see docs/ai-engine.md). */
export function performanceMetrics(s: AppState) {
  const issues = s.issues;
  const resolved = issues.filter((i) => i.resolvedAt);
  const intervened = issues.filter((i) => i.interventionAt);
  const linked = s.complaints.filter((c) => c.issueId);
  const after = intervened.flatMap((i) => s.complaints.filter((c) => c.issueId === i.id && c.createdAt > i.interventionAt!));
  const inIntervened = intervened.flatMap((i) => s.complaints.filter((c) => c.issueId === i.id));
  const decided = s.recommendations.filter((r) => r.status !== 'proposed' && r.status !== 'info_requested');
  const accepted = decided.filter((r) => r.status !== 'rejected');
  return {
    mttd: avg(issues.map((i) => minutesBetween(i.firstComplaintAt, i.detectedAt))),
    timeToIntervene: avg(intervened.map((i) => minutesBetween(i.detectedAt, i.interventionAt!))),
    mttr: avg(resolved.map((i) => minutesBetween(i.detectedAt, i.resolvedAt!))),
    recurrenceRate: inIntervened.length ? after.length / inIntervened.length : NaN,
    recurrenceCounts: { after: after.length, total: inIntervened.length },
    duplicateEffort: {
      withoutWasl: linked.length,
      withWasl: new Set(linked.map((c) => c.issueId)).size,
      reduction: linked.length ? 1 - new Set(linked.map((c) => c.issueId)).size / linked.length : NaN,
    },
    acceptanceRate: decided.length ? accepted.length / decided.length : NaN,
    acceptanceCounts: { accepted: accepted.length, decided: decided.length },
  };
}

export const METRIC_DEFINITIONS = [
  { key: 'mttd', name: 'Mean Time to Detect', ar: 'متوسط زمن الاكتشاف', formula: 'متوسط (وقت اكتشاف المشكلة − وقت أول شكوى مرتبطة بها)' },
  { key: 'mttr', name: 'Mean Time to Resolve', ar: 'متوسط زمن المعالجة', formula: 'متوسط (وقت إغلاق المشكلة − وقت اكتشافها) للمشكلات المغلقة' },
  { key: 'recurrence', name: 'Complaint Recurrence Rate', ar: 'معدل تكرار الشكاوى', formula: 'الشكاوى المرتبطة الواردة بعد بدء التدخل ÷ إجمالي الشكاوى المرتبطة بالمشكلات التي بدأ التدخل فيها' },
  { key: 'dup', name: 'Duplicate Handling Effort', ar: 'جهد المعالجة المكررة', formula: '1 − (عدد المشكلات ÷ عدد الشكاوى المرتبطة): نسبة وحدات المعالجة التي يوفرها توحيد المعالجة' },
  { key: 'precision', name: 'Complaint Linking Precision', ar: 'دقة الربط', formula: 'الأزواج المربوطة صحيحًا ÷ جميع الأزواج التي ربطها المحرك (مقارنة بمجموعة الحقيقة الأرضية)' },
  { key: 'recall', name: 'Complaint Linking Recall', ar: 'استدعاء الربط', formula: 'الأزواج المربوطة صحيحًا ÷ جميع الأزواج المرتبطة فعلًا في الحقيقة الأرضية' },
  { key: 'f1', name: 'F1 Score', ar: 'مقياس F1', formula: '2 × الدقة × الاستدعاء ÷ (الدقة + الاستدعاء)' },
  { key: 'acceptance', name: 'Recommendation Acceptance Rate', ar: 'معدل قبول التوصيات', formula: 'التوصيات المعتمدة (بما فيها المنفذة) ÷ التوصيات التي اتُّخذ فيها قرار' },
];
