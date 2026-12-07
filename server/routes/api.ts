import { Router } from 'express';
import { addComplaint, confirmHypothesis, decideRecommendation, runAnalysis } from '../../src/services/domain';
import { computeKpis, performanceMetrics } from '../../src/services/metrics';
import type { WaslService } from '../services/waslService';
import { roleOf } from '../middleware/auth';
import { HttpError } from '../middleware/errors';
import { complaintInput, confirmBody, idParam, listQuery, noteBody, rejectBody } from './schemas';

const page = <T>(items: T[], limit: number, offset: number) => ({ total: items.length, limit, offset, items: items.slice(offset, offset + limit) });

export function apiRouter(svc: WaslService) {
  const r = Router();

  r.get('/health', (_req, res) => {
    res.json({ status: 'ok', service: 'wasl-mock-crm-api', dataset: 'fictional', engine: 'wasl-engine', simulatedNow: svc.get().now });
  });

  /* ---------- complaints (mock CRM) ---------- */
  r.get('/complaints', (req, res) => {
    const q = listQuery.parse(req.query);
    let items = svc.get().complaints;
    if (q.status) items = items.filter((c) => c.status === q.status || c.analysisStatus === q.status);
    if (q.category) items = items.filter((c) => c.category === q.category);
    if (q.issueId) items = items.filter((c) => c.issueId === q.issueId);
    if (q.q) items = items.filter((c) => `${c.id} ${c.title} ${c.text}`.includes(q.q!));
    res.json(page(items, q.limit, q.offset));
  });

  r.get('/complaints/:id', (req, res) => {
    const { id } = idParam.parse(req.params);
    const c = svc.get().complaints.find((x) => x.id === id);
    if (!c) throw new HttpError(404, 'الشكوى غير موجودة');
    res.json(c);
  });

  r.post('/complaints', (req, res) => {
    const body = complaintInput.parse(req.body);
    const complaint = svc.mutate(roleOf(req.header('x-wasl-role')), (s) => {
      const out = addComplaint(s, { ...body, createdAt: body.createdAt ?? s.now });
      return { state: out.state, result: out.complaint };
    });
    res.status(201).json(complaint);
  });

  r.post('/complaints/:id/analyze', (req, res) => {
    const { id } = idParam.parse(req.params);
    const report = svc.mutate(roleOf(req.header('x-wasl-role')), (s) => {
      const out = runAnalysis(s, id);
      return { state: out.state, result: out.report };
    });
    const issue = report.issueId ? svc.get().issues.find((i) => i.id === report.issueId) : undefined;
    res.json({ ...report, issue, engine: 'wasl-engine' });
  });

  /* ---------- issues ---------- */
  r.get('/issues', (req, res) => {
    const q = listQuery.parse(req.query);
    let items = svc.get().issues;
    if (q.status) items = items.filter((i) => i.status === q.status);
    if (q.category) items = items.filter((i) => i.categories.includes(q.category!));
    res.json(page(items, q.limit, q.offset));
  });

  r.get('/issues/:id', (req, res) => {
    const { id } = idParam.parse(req.params);
    const s = svc.get();
    const issue = s.issues.find((i) => i.id === id);
    if (!issue) throw new HttpError(404, 'المشكلة غير موجودة');
    res.json({ ...issue, complaints: s.complaints.filter((c) => c.issueId === id), recommendations: s.recommendations.filter((x) => x.issueId === id) });
  });

  r.post('/issues/:id/confirm', (req, res) => {
    const { id } = idParam.parse(req.params);
    const body = confirmBody.parse(req.body ?? {});
    const issue = svc.mutate(roleOf(req.header('x-wasl-role')), (s) => {
      const target = s.issues.find((i) => i.id === id);
      if (!target) throw new HttpError(404, 'المشكلة غير موجودة');
      const hyp = body.hypothesisId ?? target.hypotheses.find((h) => h.isPrimary)?.id;
      if (!hyp) throw new HttpError(409, 'لا توجد فرضية لتأكيدها');
      const next = confirmHypothesis(s, id, hyp);
      return { state: next, result: next.issues.find((i) => i.id === id)! };
    });
    res.json(issue);
  });

  /* ---------- recommendations ---------- */
  r.get('/recommendations', (req, res) => {
    const q = listQuery.parse(req.query);
    let items = svc.get().recommendations;
    if (q.status) items = items.filter((x) => x.status === q.status);
    if (q.issueId) items = items.filter((x) => x.issueId === q.issueId);
    res.json(page(items, q.limit, q.offset));
  });

  const decide = (decision: 'approve' | 'reject') => (req: Parameters<Parameters<typeof r.post>[1]>[0], res: Parameters<Parameters<typeof r.post>[1]>[1]) => {
    const { id } = idParam.parse(req.params);
    const { note } = decision === 'reject' ? rejectBody.parse(req.body ?? {}) : noteBody.parse(req.body ?? {});
    const rec = svc.mutate(roleOf(req.header('x-wasl-role')), (s) => {
      const next = decideRecommendation(s, id, decision, note);
      return { state: next, result: next.recommendations.find((x) => x.id === id)! };
    });
    res.json(rec);
  };
  r.post('/recommendations/:id/approve', decide('approve'));
  r.post('/recommendations/:id/reject', decide('reject'));

  /* ---------- metrics & demo ---------- */
  r.get('/metrics', (_req, res) => {
    const s = svc.get();
    res.json({ kpis: computeKpis(s), performance: performanceMetrics(s), note: 'Computed from fictional demo data.' });
  });

  r.post('/demo/reset', (_req, res) => {
    const s = svc.reset();
    res.json({ status: 'reset', complaints: s.complaints.length, issues: s.issues.length });
  });

  return r;
}
