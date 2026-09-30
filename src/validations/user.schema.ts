import { z } from 'zod';

export const updateProfileSchema = z.object({
  body: z.object({
    name: z.string().min(2, 'Name must be at least 2 characters').max(100).optional(),
    image: z.string().url('Image must be a valid URL').optional().nullable(),
  }),
});

export const updateUserRoleSchema = z.object({
  params: z.object({
    id: z.string().uuid('User ID must be a valid UUID'),
  }),
  body: z.object({
    role: z.enum(['USER', 'EDITOR', 'ADMIN'], {
      errorMap: () => ({ message: 'Role must be USER, EDITOR, or ADMIN' }),
    }),
  }),
});

export const updateUserStatusSchema = z.object({
  params: z.object({
    id: z.string().uuid('User ID must be a valid UUID'),
  }),
  body: z.object({
    isActive: z.boolean({
      required_error: 'isActive status boolean is required',
    }),
  }),
});
