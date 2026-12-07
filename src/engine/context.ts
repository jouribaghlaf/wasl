import type { Complaint, EngineSettings, OperationalRecord, SiteLocation } from '@/types/domain';
import { deriveSignals, extractConcepts, hasTextSignal, type SignalId } from './concepts';
import { conceptVectorEmbedder, type EmbeddingProvider, type SparseVector } from './embeddings';

export interface ComplaintProfile {
  vector: SparseVector;
  concepts: string[];
  signals: SignalId[];
  /** true when no signal came from the text and the CRM category was used as a fallback */
  inferredOnly: boolean;
}

export interface EngineContext {
  locations: Map<string, SiteLocation>;
  operational: OperationalRecord[];
  groupProviders: Map<string, Set<string>>;
  settings: EngineSettings;
  embedder: EmbeddingProvider;
  profile(c: Complaint): ComplaintProfile;
}

export const DEFAULT_SETTINGS: EngineSettings = {
  mode: 'demo',
  linkThreshold: 0.62,
  reviewThreshold: 0.45,
  temporalWindowHours: 2,
  geoRadiusKm: 1.5,
  minClusterSize: 3,
  externalAiConsent: false,
};

export function createEngineContext(args: {
  locations: SiteLocation[];
  operational: OperationalRecord[];
  settings?: Partial<EngineSettings>;
  embedder?: EmbeddingProvider;
}): EngineContext {
  const embedder = args.embedder ?? conceptVectorEmbedder;
  const cache = new Map<string, ComplaintProfile>();
  const groupProviders = new Map<string, Set<string>>();
  for (const r of args.operational) {
    if (!r.groupId) continue;
    if (!groupProviders.has(r.groupId)) groupProviders.set(r.groupId, new Set());
    groupProviders.get(r.groupId)!.add(r.provider);
  }
  return {
    locations: new Map(args.locations.map((l) => [l.id, l])),
    operational: args.operational,
    groupProviders,
    settings: { ...DEFAULT_SETTINGS, ...args.settings },
    embedder,
    profile(c) {
      const key = `${c.id}|${c.category}|${c.title}|${c.text}`;
      let p = cache.get(key);
      if (!p) {
        const full = `${c.title}. ${c.text}`;
        const concepts = extractConcepts(full);
        const signals = deriveSignals(concepts, c.category);
        const fromText = hasTextSignal(concepts);
        p = { vector: embedder.embed(full), concepts, signals, inferredOnly: !fromText };
        cache.set(key, p);
      }
      return p;
    },
  };
}
