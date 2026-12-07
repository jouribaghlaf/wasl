import { z } from 'zod';
import { CATEGORY_IDS } from '../../src/config/taxonomy';
import type { CategoryId } from '../../src/types/domain';

export const complaintInput = z.object({
  title: z.string().trim().min(4).max(120),
  text: z.string().trim().min(10).max(1000),
  category: z.enum(CATEGORY_IDS as [CategoryId, ...CategoryId[]]),
  subcategory: z.string().max(80).optional(),
  locationId: z.string().min(1).max(60),
  groupId: z.string().max(20).optional(),
  createdAt: z.iso.datetime({ offset: true }).optional(),
  agency: z.string().max(120).optional(),
  priority: z.enum(['critical', 'high', 'medium', 'low']).optional(),
});

export const listQuery = z.object({
  status: z.string().max(40).optional(),
  category: z.enum(CATEGORY_IDS as [CategoryId, ...CategoryId[]]).optional(),
  issueId: z.string().max(20).optional(),
  q: z.string().max(100).optional(),
  limit: z.coerce.number().int().min(1).max(200).default(50),
  offset: z.coerce.number().int().min(0).default(0),
});

export const noteBody = z.object({ note: z.string().trim().max(500).optional() });
export const rejectBody = z.object({ note: z.string().trim().min(3).max(500) });
export const confirmBody = z.object({ hypothesisId: z.string().max(40).optional() });
export const idParam = z.object({ id: z.string().regex(/^[A-Z]{2,4}-[\w-]{1,20}$/) });
