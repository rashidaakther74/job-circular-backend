import { z } from 'zod';

export const jobIdParamSchema = z.object({
  params: z.object({
    jobId: z.string().uuid('Job ID must be a valid UUID'),
  }),
});

export const savedJobsQuerySchema = z.object({
  query: z.object({
    page: z.string().regex(/^\d+$/, 'Page must be a positive integer').optional(),
    limit: z.string().regex(/^\d+$/, 'Limit must be a positive integer').optional(),
    search: z.string().optional(),
    status: z.enum(['OPEN', 'CLOSING_SOON', 'EXPIRED', 'ALL']).optional(),
  }),
});
