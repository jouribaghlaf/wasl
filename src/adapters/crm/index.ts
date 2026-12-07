import type { Complaint, NewComplaintInput } from '@/types/domain';
import { complaintInputSchema } from './schema';

/**
 * Integration boundary with a beneficiary CRM.
 *
 * WASL never writes back to the CRM in this prototype: it reads complaints,
 * enriches them (links, issues, recommendations) and keeps its own state.
 * A real adapter (after the necessary approvals) would implement this
 * interface against the CRM's API; the rest of the app does not change.
 */
export interface CrmAdapter {
  readonly id: string;
  readonly simulated: boolean;
  /** Complaints recorded since an ISO timestamp (polling / webhook catch-up). */
  fetchSince(sinceIso: string): Promise<Complaint[]>;
  /** Validates and normalises a raw CRM record into WASL's input shape. */
  toInput(raw: unknown): NewComplaintInput;
}

/** In-memory adapter over fictional seed data — no network, no real CRM. */
export class MockCrmAdapter implements CrmAdapter {
  readonly id = 'mock-crm';
  readonly simulated = true;
  constructor(private source: () => Complaint[]) {}

  async fetchSince(sinceIso: string) {
    return this.source().filter((c) => c.createdAt >= sinceIso);
  }

  toInput(raw: unknown): NewComplaintInput {
    return complaintInputSchema.parse(raw);
  }
}
