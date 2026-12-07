import { z } from 'zod';
import { CATEGORY_IDS } from '@/config/taxonomy';
import type { CategoryId } from '@/types/domain';

/** Shape of a complaint record arriving from the (simulated) CRM. */
export const complaintInputSchema = z.object({
  title: z.string().trim().min(4).max(120),
  text: z.string().trim().min(10).max(1000),
  category: z.enum(CATEGORY_IDS as [CategoryId, ...CategoryId[]]),
  subcategory: z.string().max(80).optional(),
  locationId: z.string().min(1).max(60),
  groupId: z.string().max(20).optional(),
  createdAt: z.iso.datetime({ offset: true }),
  agency: z.string().max(120).optional(),
  priority: z.enum(['critical', 'high', 'medium', 'low']).optional(),
});
