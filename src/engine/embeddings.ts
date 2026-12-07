/**
 * Semantic embedding adapters.
 *
 * `ConceptVectorEmbedder` (default, runs everywhere, no network):
 *   a sparse vector made of (a) operational concepts weighted 1.0 and
 *   (b) hashed character 3-grams of the normalised text weighted 0.35.
 *   It captures paraphrases through the concept lexicon («الباص» ≈ «الحافلة»)
 *   and spelling variation through n-grams. It is NOT a neural model.
 *
 * Other providers (a local multilingual sentence-embedding model, or a
 * server-side provider) implement the same `EmbeddingProvider` interface and
 * can be plugged into the engine through `createEngineContext`.
 */
import { extractConcepts } from './concepts';
import { normalizeArabic } from './normalize';

export type SparseVector = Map<string, number>;

export interface EmbeddingProvider {
  id: string;
  label: string;
  /** true when the provider is a trained neural/LLM model */
  neural: boolean;
  embed(text: string): SparseVector;
}

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) % 1024;
}

export const conceptVectorEmbedder: EmbeddingProvider = {
  id: 'concept-vector-v1',
  label: 'تمثيل دلالي محلي (معجم مفاهيم تشغيلية + n-grams)',
  neural: false,
  embed(text: string): SparseVector {
    const v: SparseVector = new Map();
    for (const c of extractConcepts(text)) v.set(`c:${c}`, 1);
    const norm = ` ${normalizeArabic(text)} `;
    for (let i = 0; i < norm.length - 2; i++) {
      const g = norm.slice(i, i + 3);
      if (g.trim().length < 2) continue;
      const k = `g:${hash(g)}`;
      v.set(k, (v.get(k) ?? 0) + 0.35);
    }
    return v;
  },
};

export function cosine(a: SparseVector, b: SparseVector, prefix?: string): number {
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (const [k, x] of a) {
    if (prefix && !k.startsWith(prefix)) continue;
    na += x * x;
    const y = b.get(k);
    if (y !== undefined) dot += x * y;
  }
  for (const [k, y] of b) {
    if (prefix && !k.startsWith(prefix)) continue;
    nb += y * y;
  }
  if (!na || !nb) return 0;
  return dot / Math.sqrt(na * nb);
}

/** Semantic similarity = 0.7 × concept cosine + 0.3 × n-gram cosine. */
export function semanticSimilarity(a: SparseVector, b: SparseVector): { score: number; concept: number; lexical: number } {
  const concept = cosine(a, b, 'c:');
  const lexical = cosine(a, b, 'g:');
  return { score: 0.7 * concept + 0.3 * lexical, concept, lexical };
}
