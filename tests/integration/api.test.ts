// @vitest-environment node
import request from 'supertest';
import { describe, expect, it, beforeEach } from 'vitest';
import { createApp } from '../../server/app';
import { DEMO_COMPLAINT } from '../../src/data/seed/complaints';
import { riyadh } from '../../src/utils/time';

const MINA = 'خلل محتمل في تنظيم حركة النقل تسبب في تأخر الوصول إلى السكن والإعاشة وزيادة مدة انتظار الحجاج.';

describe('Mock CRM API', () => {
  let app: ReturnType<typeof createApp>['app'];
  beforeEach(() => {
    app = createApp().app;
  });

  it('reports health with the fictional dataset and the local engine', async () => {
    const res = await request(app).get('/api/health').expect(200);
    expect(res.body).toMatchObject({ status: 'ok', dataset: 'fictional', engine: 'wasl-engine' });
  });

  it('lists seeded complaints with pagination', async () => {
    const res = await request(app).get('/api/complaints?limit=10&offset=5').expect(200);
    expect(res.body.total).toBeGreaterThanOrEqual(100);
    expect(res.body.items).toHaveLength(10);
  });

  it('rejects invalid complaints with 400 and field-level issues', async () => {
    const res = await request(app).post('/api/complaints').send({ title: 'x', category: 'unknown' }).expect(400);
    expect(res.body.error.code).toBe('validation_error');
    expect(res.body.error.issues.map((i: { path: string }) => i.path)).toEqual(expect.arrayContaining(['title', 'text', 'category']));
  });

  it('rejects malformed JSON with 400', async () => {
    await request(app).post('/api/complaints').set('content-type', 'application/json').send('{bad').expect(400);
  });

  it('creates and analyses the Mina complaint into a new shared issue with the expected hypothesis', async () => {
    const created = await request(app)
      .post('/api/complaints')
      .send({ title: DEMO_COMPLAINT.title, text: DEMO_COMPLAINT.text, category: DEMO_COMPLAINT.category, locationId: DEMO_COMPLAINT.locationId, groupId: DEMO_COMPLAINT.groupId, createdAt: riyadh(DEMO_COMPLAINT.date, DEMO_COMPLAINT.time), priority: 'high' })
      .expect(201);
    const analysis = await request(app).post(`/api/complaints/${created.body.id}/analyze`).expect(200);
    expect(analysis.body.outcome.decision).toBe('new_issue');
    expect(analysis.body.issue.complaintIds).toHaveLength(5);
    expect(new Set(analysis.body.issue.categories).size).toBeGreaterThanOrEqual(4);
    expect(analysis.body.issue.hypotheses[0].statement).toBe(MINA);
    expect(analysis.body.engine).toBe('wasl-engine');

    const issue = await request(app).get(`/api/issues/${analysis.body.issueId}`).expect(200);
    expect(issue.body.recommendations.length).toBeGreaterThan(0);
  });

  it('confirms a hypothesis and approves / rejects recommendations with status transitions', async () => {
    const issues = await request(app).get('/api/issues?status=new').expect(200);
    const issueId = issues.body.items[0].id;
    const confirmed = await request(app).post(`/api/issues/${issueId}/confirm`).send({}).expect(200);
    expect(confirmed.body.status).toBe('pending_approval');

    const recs = await request(app).get(`/api/recommendations?issueId=${issueId}&status=proposed`).expect(200);
    const [first, second] = recs.body.items;
    const approved = await request(app).post(`/api/recommendations/${first.id}/approve`).send({}).expect(200);
    expect(approved.body.status).toBe('approved');
    const after = await request(app).get(`/api/issues/${issueId}`).expect(200);
    expect(after.body.status).toBe('in_progress');

    await request(app).post(`/api/recommendations/${second.id}/reject`).send({}).expect(400); // note required
    const rejected = await request(app).post(`/api/recommendations/${second.id}/reject`).send({ note: 'غير مناسبة للموقع' }).expect(200);
    expect(rejected.body.status).toBe('rejected');
  });

  it('enforces simulated role permissions (agent cannot approve)', async () => {
    const recs = await request(app).get('/api/recommendations?status=proposed').expect(200);
    const res = await request(app).post(`/api/recommendations/${recs.body.items[0].id}/approve`).set('x-wasl-role', 'agent').send({}).expect(403);
    expect(res.body.error.code).toBe('forbidden');
    await request(app).get('/api/issues').set('x-wasl-role', 'hacker').expect(200); // role ignored on reads
    await request(app).post(`/api/recommendations/${recs.body.items[0].id}/approve`).set('x-wasl-role', 'admin').send({}).expect(400);
  });

  it('returns 404 for unknown entities and routes', async () => {
    await request(app).get('/api/issues/ISS-999').expect(404);
    await request(app).get('/api/nope').expect(404);
    await request(app).get('/api/complaints/<script>').expect(400);
  });

  it('computes metrics and resets the demo', async () => {
    const m = await request(app).get('/api/metrics').expect(200);
    expect(m.body.kpis.totalComplaints).toBeGreaterThanOrEqual(100);
    await request(app).post('/api/complaints').send({ title: 'شكوى اختبار', text: 'نص شكوى اختبارية طويل بما يكفي', category: 'cleaning', locationId: 'mina-a112' }).expect(201);
    const reset = await request(app).post('/api/demo/reset').expect(200);
    expect(reset.body.status).toBe('reset');
    const after = await request(app).get('/api/complaints?limit=1').expect(200);
    expect(after.body.total).toBe(m.body.kpis.totalComplaints);
  });

  it('requires x-api-key when WASL_API_KEY is configured (health stays open)', async () => {
    const secured = createApp({ apiKey: 'test-key-123' }).app;
    await request(secured).get('/api/health').expect(200);
    await request(secured).get('/api/issues').expect(401);
    await request(secured).get('/api/issues').set('x-api-key', 'wrong').expect(401);
    await request(secured).get('/api/issues').set('x-api-key', 'test-key-123').expect(200);
  });
});
