/**
 * Ground-truth evaluation corpus: every seeded complaint plus the live demo
 * complaint, each labelled with its expected group (or none) and its split.
 * The engine is evaluated in batch mode, exactly as it runs on real data.
 */
import type { Complaint } from '@/types/domain';
import type { GroundTruthLabel } from '@/engine/evaluation';
import { buildRawComplaints, DEMO_COMPLAINT, rawCreatedAt } from '@/data/seed/complaints';
import { LOCATIONS } from '@/data/seed/locations';
import { OPERATIONAL_RECORDS } from '@/data/seed/operational';
import { createEngineContext } from '@/engine/context';

export function buildEvaluationCorpus() {
  const raws = [
    ...buildRawComplaints(),
    { ...DEMO_COMPLAINT, key: 'S5', gt: { group: 'G-MINA-TRANSPORT', kind: 'cluster' as const, split: 'tuning' as const } },
  ];
  const complaints: Complaint[] = raws.map((r, i) => ({
    id: `EVAL-${String(i + 1).padStart(3, '0')}`,
    title: r.title,
    text: r.text,
    category: r.category,
    subcategory: r.subcategory,
    locationId: r.locationId,
    groupId: r.groupId,
    createdAt: rawCreatedAt(r),
    agency: '',
    status: 'new',
    priority: 'medium',
    analysisStatus: 'pending',
    analysisLog: [],
    source: 'crm-seed',
  }));
  const labels: GroundTruthLabel[] = raws.map((r, i) => ({ complaintId: complaints[i].id, ...r.gt }));
  const ctx = createEngineContext({ locations: LOCATIONS, operational: OPERATIONAL_RECORDS });
  return { complaints, labels, ctx };
}
