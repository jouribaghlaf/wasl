import { describe, expect, it } from 'vitest';
import {
  closeIssue,
  completeRecommendation,
  confirmHypothesis,
  decideRecommendation,
  DomainError,
  rejectHypothesis,
  removeComplaintFromIssue,
  setRole,
  startRecommendation,
} from '@/services/domain';
import { seedState } from '../fixtures/seed';

const issueIn = (s: ReturnType<typeof seedState>, status: string) => s.issues.find((i) => i.status === status)!;

describe('issue & recommendation workflow', () => {
  it('confirming the primary hypothesis moves a new issue to pending approval and audits it', () => {
    const s = seedState();
    const issue = issueIn(s, 'new');
    const hyp = issue.hypotheses.find((h) => h.isPrimary)!;
    const next = confirmHypothesis(s, issue.id, hyp.id);
    const updated = next.issues.find((i) => i.id === issue.id)!;
    expect(updated.status).toBe('pending_approval');
    expect(updated.hypotheses.find((h) => h.id === hyp.id)!.status).toBe('confirmed');
    expect(next.audit.length).toBeGreaterThan(s.audit.length);
    expect(s.issues.find((i) => i.id === issue.id)!.status).toBe('new'); // input untouched (pure)
  });

  it('rejecting a hypothesis keeps it visible and marked rejected', () => {
    const s = seedState();
    const issue = issueIn(s, 'new');
    const hyp = issue.hypotheses[0];
    const next = rejectHypothesis(s, issue.id, hyp.id, 'لا تدعمه البيانات');
    expect(next.issues.find((i) => i.id === issue.id)!.hypotheses.find((h) => h.id === hyp.id)!.status).toBe('rejected');
  });

  it('approve → start → complete moves the issue to monitoring with an impact series; closing needs explicit action', () => {
    let s = seedState();
    const issue = issueIn(s, 'new');
    const recs = s.recommendations.filter((r) => r.issueId === issue.id);
    s = decideRecommendation(s, recs[0].id, 'approve');
    expect(s.issues.find((i) => i.id === issue.id)!.status).toBe('in_progress');
    for (const r of recs.slice(1)) s = decideRecommendation(s, r.id, 'reject', 'غير مطلوبة');
    s = startRecommendation(s, recs[0].id);
    s = completeRecommendation(s, recs[0].id, 'improving');
    const monitored = s.issues.find((i) => i.id === issue.id)!;
    expect(monitored.status).toBe('monitoring');
    const impact = s.impact.find((x) => x.issueId === issue.id)!;
    expect(impact.series.some((p) => p.simulated)).toBe(true);
    expect(impact.series.some((p) => !p.simulated)).toBe(true);
    s = closeIssue(s, issue.id);
    expect(s.issues.find((i) => i.id === issue.id)!.status).toBe('resolved');
  });

  it('rejecting a recommendation requires a note', () => {
    const s = seedState();
    const rec = s.recommendations.find((r) => r.status === 'proposed')!;
    expect(() => decideRecommendation(s, rec.id, 'reject')).toThrow(DomainError);
  });

  it('cannot close an issue that is not under monitoring', () => {
    const s = seedState();
    expect(() => closeIssue(s, issueIn(s, 'new').id)).toThrow(DomainError);
  });

  it('enforces role permissions in the domain layer', () => {
    const agent = setRole(seedState(), 'agent');
    const rec = agent.recommendations.find((r) => r.status === 'proposed')!;
    try {
      decideRecommendation(agent, rec.id, 'approve');
      expect.unreachable();
    } catch (e) {
      expect(e).toBeInstanceOf(DomainError);
      expect((e as DomainError).code).toBe('forbidden');
    }
  });

  it('removing a complaint from an issue unlinks it and records the decision', () => {
    const s = seedState();
    const issue = s.issues.find((i) => i.complaintIds.length > 4)!;
    const cid = issue.complaintIds[0];
    const next = removeComplaintFromIssue(s, issue.id, cid);
    expect(next.issues.find((i) => i.id === issue.id)!.complaintIds).not.toContain(cid);
    expect(next.complaints.find((c) => c.id === cid)!.issueId).toBeUndefined();
  });
});
