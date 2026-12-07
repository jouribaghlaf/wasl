/** Prints the engine's linking metrics on the ground-truth dataset. `npm run evaluate` */
import { evaluateAll } from '@/engine/evaluation';
import { buildEvaluationCorpus } from '@/services/evaluationDataset';

const { complaints, labels, ctx } = buildEvaluationCorpus();
const r = evaluateAll(complaints, labels, ctx);
const rows = [r.tuning, r.test, r.all].map((m) => ({
  split: m.split,
  complaints: m.complaints,
  precision: m.precision,
  recall: m.recall,
  f1: m.f1,
  'TP/FP/FN': `${m.tp}/${m.fp}/${m.fn}`,
  clusters: `${m.clustersFound}/${m.clustersExpected}`,
  'decoys linked': `${m.decoysWronglyLinked}/${m.decoys}`,
  'ambiguous auto-linked': `${m.ambiguousAutoLinked}/${m.ambiguous}`,
}));
console.table(rows);
console.log(`pairs scored: ${r.pairs}, runtime: ${r.runtimeMs} ms`);
console.log(JSON.stringify({ generatedAt: 'deterministic', ...r }, null, 2));
