/**
 * Offline evaluation of complaint linking against the ground-truth dataset.
 * Pairwise metrics: a pair is "predicted linked" when both complaints fall in
 * the same detected cluster; "truly linked" when they share a ground-truth group.
 * Ambiguous complaints are excluded from precision/recall and reported separately.
 */
import type { Complaint } from '@/types/domain';
import { analyzeCorpus } from './analyzer';
import type { EngineContext } from './context';

export interface GroundTruthLabel {
  complaintId: string;
  group: string | null;
  kind: 'cluster' | 'standalone' | 'text_similar_decoy' | 'ambiguous';
  split: 'tuning' | 'test';
}

export interface SplitMetrics {
  split: 'tuning' | 'test' | 'all';
  complaints: number;
  truePairs: number;
  predictedPairs: number;
  tp: number;
  fp: number;
  fn: number;
  precision: number;
  recall: number;
  f1: number;
  decoysWronglyLinked: number;
  decoys: number;
  ambiguousAutoLinked: number;
  ambiguous: number;
  clustersFound: number;
  clustersExpected: number;
}

export function evaluateLinking(
  complaints: Complaint[],
  labels: GroundTruthLabel[],
  ctx: EngineContext,
  split: SplitMetrics['split'],
  precomputed?: string[][],
): SplitMetrics {
  const inSplit = labels.filter((l) => split === 'all' || l.split === split);
  const ids = new Set(inSplit.map((l) => l.complaintId));
  // The engine sees the whole corpus (as in production); metrics count only pairs inside the split.
  const clusters = precomputed ?? analyzeCorpus(complaints, ctx).clusters;
  const predicted = new Map<string, number>();
  clusters.forEach((c, i) => c.forEach((id) => predicted.set(id, i)));
  const label = new Map(labels.map((l) => [l.complaintId, l]));

  const evalIds = [...ids].filter((id) => label.get(id)!.kind !== 'ambiguous');
  let tp = 0, fp = 0, fn = 0, truePairs = 0, predictedPairs = 0;
  for (let i = 0; i < evalIds.length; i++)
    for (let j = i + 1; j < evalIds.length; j++) {
      const a = label.get(evalIds[i])!;
      const b = label.get(evalIds[j])!;
      const truth = a.group !== null && a.group === b.group;
      const pa = predicted.get(a.complaintId);
      const pred = pa !== undefined && pa === predicted.get(b.complaintId);
      if (truth) truePairs++;
      if (pred) predictedPairs++;
      if (truth && pred) tp++;
      else if (pred) fp++;
      else if (truth) fn++;
    }
  const precision = tp + fp ? tp / (tp + fp) : 1;
  const recall = tp + fn ? tp / (tp + fn) : 1;
  const f1 = precision + recall ? (2 * precision * recall) / (precision + recall) : 0;
  const decoys = inSplit.filter((l) => l.kind === 'text_similar_decoy');
  const ambiguous = inSplit.filter((l) => l.kind === 'ambiguous');
  const expectedGroups = new Set(inSplit.filter((l) => l.group).map((l) => l.group));
  const foundGroups = new Set(
    clusters.filter((c) => c.some((id) => ids.has(id))).map((c) => c.map((id) => label.get(id)?.group).find(Boolean)),
  );
  const r = (n: number) => Math.round(n * 1000) / 1000;
  return {
    split,
    complaints: inSplit.length,
    truePairs,
    predictedPairs,
    tp,
    fp,
    fn,
    precision: r(precision),
    recall: r(recall),
    f1: r(f1),
    decoys: decoys.length,
    decoysWronglyLinked: decoys.filter((d) => predicted.has(d.complaintId)).length,
    ambiguous: ambiguous.length,
    ambiguousAutoLinked: ambiguous.filter((d) => predicted.has(d.complaintId)).length,
    clustersExpected: expectedGroups.size,
    clustersFound: [...expectedGroups].filter((g) => foundGroups.has(g)).length,
  };
}

/** Runs the engine once over the corpus and reports every split. */
export function evaluateAll(complaints: Complaint[], labels: GroundTruthLabel[], ctx: EngineContext) {
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const { clusters } = analyzeCorpus(complaints, ctx);
  const ms = (typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0;
  return {
    tuning: evaluateLinking(complaints, labels, ctx, 'tuning', clusters),
    test: evaluateLinking(complaints, labels, ctx, 'test', clusters),
    all: evaluateLinking(complaints, labels, ctx, 'all', clusters),
    runtimeMs: Math.round(ms),
    pairs: (complaints.length * (complaints.length - 1)) / 2,
  };
}
