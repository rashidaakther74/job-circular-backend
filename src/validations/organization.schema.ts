import { z } from 'zod';

const optionalUrl = z
  .string()
  .url('Must be a valid URL')
  .optional()
  .or(z.literal(''))
  .transform((val) => (val === '' ? undefined : val));

export const createOrganizationSchema = z.object({
  body: z.object({
    name: z.string().min(2, 'Name must be at least 2 characters long').max(150),
    slug: z.string().optional(),
    description: z.string().max(2000).optional().nullable(),
    logo: optionalUrl.nullable(),
    website: optionalUrl.nullable(),
  }),
});

export const updateOrganizationSchema = z.object({
  params: z.object({
    id: z.string().uuid('Organization ID must be a valid UUID'),
  }),
  body: z.object({
    name: z.string().min(2).max(150).optional(),
    slug: z.string().optional(),
    description: z.string().max(2000).optional().nullable(),
    logo: optionalUrl.nullable(),
    website: optionalUrl.nullable(),
  }),
});
