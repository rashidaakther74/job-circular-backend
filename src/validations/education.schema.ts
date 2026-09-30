import { z } from 'zod';

export const createEducationSchema = z.object({
  body: z.object({
    name: z.string().min(2, 'Name must be at least 2 characters long').max(100),
    slug: z.string().optional(),
  }),
});

export const updateEducationSchema = z.object({
  params: z.object({
    id: z.string().uuid('Education level ID must be a valid UUID'),
  }),
  body: z.object({
    name: z.string().min(2).max(100).optional(),
    slug: z.string().optional(),
  }),
});
