import { describe, expect, it } from 'vitest';
import { addComplaint, runAnalysis } from '@/services/domain';
import { DEMO_COMPLAINT } from '@/data/seed/complaints';
import { riyadh } from '@/utils/time';
import { idOf, seedState } from '../fixtures/seed';

const MINA = 'خلل محتمل في تنظيم حركة النقل تسبب في تأخر الوصول إلى السكن والإعاشة وزيادة مدة انتظار الحجاج.';

function demoInput() {
  return { title: DEMO_COMPLAINT.title, text: DEMO_COMPLAINT.text, category: DEMO_COMPLAINT.category, locationId: DEMO_COMPLAINT.locationId, groupId: DEMO_COMPLAINT.groupId, createdAt: riyadh(DEMO_COMPLAINT.date, DEMO_COMPLAINT.time), priority: 'high' as const };
}

describe('analysis of the Mina demo complaint', () => {
  const base = seedState();
  const { state: withC, complaint } = addComplaint(base, demoInput());
  const { state, report } = runAnalysis(withC, complaint.id);
  const issue = state.issues.find((i) => i.id === report.issueId)!;

  it('creates a new shared issue from 5 complaints across 5 categories', () => {
    expect(report.outcome.decision).toBe('new_issue');
    expect(report.createdIssue).toBe(true);
    expect(issue.complaintIds.sort()).toEqual([idOf('S1'), idOf('S2'), idOf('S3'), idOf('S4'), complaint.id].sort());
    expect(new Set(issue.categories)).toEqual(new Set(['transport', 'housing', 'catering', 'field', 'organization']));
  });

  it('produces the expected explainable hypothesis, flagged as a hypothesis not a certainty', () => {
    const primary = issue.hypotheses.find((h) => h.isPrimary)!;
    expect(primary.statement).toBe(MINA);
    expect(primary.status).toBe('proposed');
    expect(primary.verificationNeeded.length).toBeGreaterThan(0);
    expect(issue.priority).toBe('critical');
  });

  it('lists text-similar complaints it deliberately did NOT link', () => {
    const excluded = report.outcome.excludedSimilar.map((e) => e.complaintId);
    expect(excluded).toContain(idOf('D1'));
    expect(issue.complaintIds).not.toContain(idOf('D1'));
    expect(issue.complaintIds).not.toContain(idOf('D2'));
  });

  it('generates RAG recommendations including the transport actions', () => {
    const recs = state.recommendations.filter((r) => r.issueId === issue.id);
    expect(recs.length).toBeGreaterThanOrEqual(3);
    expect(recs.map((r) => r.title)).toContain('التحقق من حالة الحافلات المخصصة للموقع');
    for (const r of recs) {
      expect(r.status).toBe('proposed');
      expect(r.kbRefs.length).toBeGreaterThan(0);
    }
  });

  it('is deterministic', () => {
    const again = runAnalysis(addComplaint(seedState(), demoInput()).state, complaint.id);
    expect(again.report.issueId).toBe(report.issueId);
    expect(again.state.issues.find((i) => i.id === again.report.issueId)!.hypotheses[0].statement).toBe(MINA);
  });
});

describe('analysis routing', () => {
  it('sends an ambiguous complaint to human review or standalone — never auto-links', () => {
    const base = seedState();
    const { state, complaint } = addComplaint(base, { title: 'الوضع غير جيد', text: 'الوضع غير مرتب اليوم ونحتاج من يتابع معنا', category: 'organization', locationId: 'mina-a112', groupId: 'MN-112', createdAt: base.now });
    const { report } = runAnalysis(state, complaint.id);
    expect(['review', 'standalone']).toContain(report.outcome.decision);
    expect(report.issueId).toBeUndefined();
  });

  it('attaches a new related complaint to an existing open issue', () => {
    const s = seedState();
    const hvac = s.issues.find((i) => i.categories.includes('housing') && i.locationId === 'mina-c34')!;
    const last = s.complaints.filter((c) => c.issueId === hvac.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
    const { state, complaint } = addComplaint(s, { title: 'المكيف متعطل', text: 'المكيف في الخيمة لا يعمل والحرارة مرتفعة جدا', category: 'housing', locationId: 'mina-c34', groupId: last.groupId, createdAt: new Date(Date.parse(last.createdAt) + 20 * 60000).toISOString() });
    const { report } = runAnalysis(state, complaint.id);
    expect(report.outcome.decision).toBe('attach');
    expect(report.issueId).toBe(hvac.id);
  });
});
