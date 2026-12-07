import { describe, expect, it } from 'vitest';
import { buildRawComplaints } from '@/data/seed/complaints';
import { buildGroundTruth, buildInitialState } from '@/services/seed';
import { buildEvaluationCorpus } from '@/services/evaluationDataset';
import { evaluateAll } from '@/engine/evaluation';
import { computeKpis, DEFAULT_FILTERS, filterComplaints } from '@/services/metrics';

const PERSONAL_DATA = /\b\d{10}\b|@|هوية رقم|جواز/;

describe('fictional seed dataset', () => {
  const raws = buildRawComplaints();

  it('has at least 100 Arabic complaints with ground truth and a separate test split', () => {
    expect(raws.length).toBeGreaterThanOrEqual(100);
    const labels = buildGroundTruth();
    expect(labels).toHaveLength(raws.length);
    const test = labels.filter((l) => l.split === 'test');
    const tuning = labels.filter((l) => l.split === 'tuning');
    expect(test.length).toBeGreaterThan(20);
    expect(tuning.length).toBeGreaterThan(20);
    const groupsBySplit = (split: string) => new Set(labels.filter((l) => l.split === split && l.group).map((l) => l.group));
    for (const g of groupsBySplit('test')) expect(groupsBySplit('tuning').has(g)).toBe(false);
    expect(labels.some((l) => l.kind === 'text_similar_decoy')).toBe(true);
    expect(labels.some((l) => l.kind === 'ambiguous')).toBe(true);
  });

  it('contains no personal identifiers', () => {
    for (const r of raws) expect(`${r.title} ${r.text}`).not.toMatch(PERSONAL_DATA);
  });

  it('is deterministic across builds', () => {
    expect(JSON.stringify(buildInitialState())).toBe(JSON.stringify(buildInitialState()));
  });

  it('starts with seeded issues across lifecycle states and the demo complaints pending', () => {
    const s = buildInitialState();
    expect(new Set(s.issues.map((i) => i.status)).size).toBeGreaterThanOrEqual(5);
    expect(s.complaints.filter((c) => c.analysisStatus === 'pending').length).toBe(4);
  });
});

describe('engine evaluation on ground truth', () => {
  const { complaints, labels, ctx } = buildEvaluationCorpus();
  const res = evaluateAll(complaints, labels, ctx);

  it('keeps precision high and never links decoys or ambiguous complaints on the held-out test split', () => {
    expect(res.test.precision).toBeGreaterThanOrEqual(0.9);
    expect(res.test.recall).toBeGreaterThan(0.7);
    expect(res.test.decoysWronglyLinked).toBe(0);
    expect(res.test.ambiguousAutoLinked).toBe(0);
    expect(res.test.clustersFound).toBe(res.test.clustersExpected);
  });

  it('computes metrics consistently (F1 = harmonic mean)', () => {
    for (const m of [res.tuning, res.test, res.all]) {
      const f1 = m.precision + m.recall ? (2 * m.precision * m.recall) / (m.precision + m.recall) : 0;
      expect(m.f1).toBeCloseTo(f1, 2);
      expect(m.tp + m.fn).toBe(m.truePairs);
    }
  });
});

describe('metrics', () => {
  it('derives KPIs dynamically from state', () => {
    const s = buildInitialState();
    const k = computeKpis(s);
    expect(k.totalComplaints).toBe(s.complaints.length);
    expect(k.linkedComplaints + k.unlinkedComplaints).toBe(k.totalComplaints);
    expect(k.issuesDetected).toBe(s.issues.length);
    const onlyTransport = filterComplaints(s, { ...DEFAULT_FILTERS, category: 'transport' });
    expect(onlyTransport.every((c) => c.category === 'transport')).toBe(true);
  });
});
