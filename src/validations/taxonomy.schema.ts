import { z } from 'zod';

export const createTaxonomySchema = z.object({
  body: z.object({
    name: z.string({
      required_error: 'Name is required',
    }).min(2, 'Name must be at least 2 characters long').max(100),
    description: z.string().optional().nullable(),
  }).strict(),
});

export const updateTaxonomySchema = z.object({
  params: z.object({
    id: z.string().uuid('ID must be a valid UUID'),
  }),
  body: z.object({
    name: z.string().min(2).max(100).optional(),
    description: z.string().optional().nullable(),
  }).strict(),
});
