import type { RequestHandler } from 'express';
import { timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import type { RoleId } from '../../src/types/domain';

/**
 * Optional shared-key protection for the mock API: when WASL_API_KEY is set,
 * every /api route except /api/health requires the `x-api-key` header.
 * This is a prototype safeguard, not production authentication.
 */
export function apiKeyGuard(key: string | undefined): RequestHandler {
  if (!key) return (_req, _res, next) => next();
  const expected = Buffer.from(key);
  return (req, res, next) => {
    if (req.path === '/health') return next();
    const got = Buffer.from(String(req.header('x-api-key') ?? ''));
    if (got.length === expected.length && timingSafeEqual(got, expected)) return next();
    res.status(401).json({ error: { code: 'unauthorized', message: 'مفتاح API غير صالح أو مفقود' } });
  };
}

const roleSchema = z.enum(['agent', 'supervisor', 'decision_maker']);

/** Simulated role for permission checks, from the `x-wasl-role` header. */
export function roleOf(header: string | undefined): RoleId | undefined {
  if (!header) return undefined;
  return roleSchema.parse(header);
}
