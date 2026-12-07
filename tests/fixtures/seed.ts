import { buildRawComplaints } from '../../src/data/seed/complaints';
import { buildInitialState } from '../../src/services/seed';
import type { AppState, Complaint } from '../../src/types/domain';

const raws = buildRawComplaints();
/** Seed complaint id for a scenario key (e.g. 'S1', 'D1', 'Q3'). */
export const idOf = (key: string) => {
  const i = raws.findIndex((r) => r.key === key);
  if (i < 0) throw new Error(`unknown seed key ${key}`);
  return `CRM-26-${String(i + 1).padStart(4, '0')}`;
};
export const keysWhere = (pred: (r: (typeof raws)[number]) => boolean) => raws.filter(pred).map((r) => r.key);

let cached: AppState | null = null;
export const seedState = (): AppState => structuredClone((cached ??= buildInitialState()));
export const complaint = (s: AppState, key: string): Complaint => s.complaints.find((c) => c.id === idOf(key))!;
