import { describe, expect, it } from 'vitest';
import { MockCrmAdapter } from '@/adapters/crm';
import { seedState } from '../fixtures/seed';

describe('MockCrmAdapter', () => {
  const s = seedState();
  const crm = new MockCrmAdapter(() => s.complaints);

  it('is explicitly marked as simulated', () => {
    expect(crm.simulated).toBe(true);
  });

  it('returns complaints since a timestamp', async () => {
    const since = '2026-05-28T00:00:00+03:00';
    const out = await crm.fetchSince(new Date(since).toISOString());
    expect(out.length).toBeGreaterThan(0);
    expect(out.every((c) => c.createdAt >= new Date(since).toISOString())).toBe(true);
  });

  it('validates raw CRM records', () => {
    expect(() => crm.toInput({ title: 'x' })).toThrow();
    const ok = crm.toInput({ title: 'تأخر الحافلة', text: 'الحافلة لم تصل في موعدها المحدد', category: 'transport', locationId: 'kudai', createdAt: '2026-05-28T10:00:00+03:00' });
    expect(ok.category).toBe('transport');
  });
});
