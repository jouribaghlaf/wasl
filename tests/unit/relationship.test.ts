import { describe, expect, it } from 'vitest';
import { scorePair, bandFor } from '@/engine/relationship';
import { engineContext } from '@/services/domain';
import { complaint, seedState } from '../fixtures/seed';

describe('multi-factor relationship scoring', () => {
  const s = seedState();
  const ctx = engineContext(s);

  it('links complaints of DIFFERENT categories that share an operational context (S1 transport ↔ S3 catering)', () => {
    const r = scorePair(complaint(s, 'S1'), complaint(s, 'S3'), ctx);
    expect(complaint(s, 'S1').category).not.toBe(complaint(s, 'S3').category);
    expect(r.score).toBeGreaterThanOrEqual(ctx.settings.linkThreshold);
    expect(r.band).not.toBeNull();
    expect(r.evidence.map((e) => e.label)).toEqual(expect.arrayContaining(['تخصان الموقع نفسه']));
  });

  it('does NOT link a text-similar complaint from another place and day (S1 ↔ D1 decoy)', () => {
    const a = complaint(s, 'S1');
    const d = complaint(s, 'D1');
    expect(d.title).toBe(a.title); // identical wording …
    const r = scorePair(a, d, ctx);
    expect(r.semanticRaw).toBeGreaterThan(0.5); // … high text similarity …
    expect(r.score).toBeLessThan(ctx.settings.linkThreshold); // … but gated by context
    expect(r.gated.length).toBeGreaterThan(0);
  });

  it('does NOT link a same-place text-similar complaint from a different day (S1 ↔ D2)', () => {
    const r = scorePair(complaint(s, 'S1'), complaint(s, 'D2'), ctx);
    expect(r.score).toBeLessThan(ctx.settings.linkThreshold);
  });

  it('never auto-links a vague complaint (Q1) — at most a review band', () => {
    for (const k of ['S1', 'S2', 'S3', 'S4']) {
      const r = scorePair(complaint(s, 'Q1'), complaint(s, k), ctx);
      expect(r.score).toBeLessThan(ctx.settings.linkThreshold);
    }
  });

  it('is symmetric and bounded', () => {
    const a = scorePair(complaint(s, 'S2'), complaint(s, 'S4'), ctx);
    const b = scorePair(complaint(s, 'S4'), complaint(s, 'S2'), ctx);
    expect(a.score).toBeCloseTo(b.score, 6);
    expect(a.score).toBeGreaterThanOrEqual(0);
    expect(a.score).toBeLessThanOrEqual(1);
  });

  it('maps scores to evidence bands by threshold', () => {
    expect(bandFor(0.9, ctx)).toBe('strong');
    expect(bandFor(0.65, ctx)).toBe('moderate');
    expect(bandFor(0.5, ctx)).toBe('weak');
    expect(bandFor(0.1, ctx)).toBeNull();
  });
});
