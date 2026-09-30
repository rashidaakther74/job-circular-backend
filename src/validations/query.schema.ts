import { z } from 'zod';

export const jobQuerySchema = z.object({
  query: z.object({
    search: z.string().optional(),
    category: z.string().optional(),
    categories: z
      .string()
      .optional()
      .transform((val) => (val ? val.split(',').map((s) => s.trim()) : undefined)),
    education: z.string().optional(),
    location: z.string().optional(),
    experience: z.string().optional(),
    organization: z.string().optional(),
    status: z.enum(['DRAFT', 'PUBLISHED', 'CLOSED', 'CANCELLED']).optional(),
    featured: z
      .string()
      .optional()
      .transform((val) => (val === 'true' ? true : val === 'false' ? false : undefined)),
    page: z.string().optional(),
    limit: z.string().optional(),
    sort: z.enum(['newest', 'oldest', 'deadline', 'salary']).default('newest'),
  }),
});

export const paginationQuerySchema = z.object({
  query: z.object({
    page: z.string().optional(),
    limit: z.string().optional(),
    search: z.string().optional(),
  }),
});

export const idParamSchema = z.object({
  params: z.object({
    id: z.string().uuid('ID must be a valid UUID'),
  }),
});

export const slugParamSchema = z.object({
  params: z.object({
    slug: z.string().min(1, 'Slug is required'),
  }),
});
