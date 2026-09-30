import { z } from 'zod';

const optionalUrl = z
  .string()
  .url('Must be a valid URL')
  .optional()
  .or(z.literal(''))
  .transform((val) => (val === '' ? undefined : val));

export const createJobSchema = z.object({
  body: z
    .object({
      title: z.string().min(3, 'Title must be at least 3 characters long').max(255),
      slug: z.string().optional(),
      organizationId: z.string().uuid('Organization ID must be a valid UUID'),
      description: z.string().min(10, 'Description must be at least 10 characters long'),
      responsibilities: z.string().optional(),
      requirements: z.string().optional(),
      eligibility: z.string().optional(),
      applicationProcess: z.string().optional(),
      vacancy: z.number().int().positive('Vacancy must be a positive integer').optional().nullable(),
      salary: z.string().max(100).optional().nullable(),
      experience: z.string().max(200).optional().nullable(),
      ageLimit: z.string().max(100).optional().nullable(),
      gender: z.string().max(50).optional().nullable(),
      applicationFee: z.string().max(100).optional().nullable(),
      publishedAt: z.string().datetime({ message: 'Invalid publishedAt date format' }).optional().nullable(),
      applicationStart: z
        .string()
        .datetime({ message: 'Invalid applicationStart date format' })
        .optional()
        .nullable(),
      deadline: z.string().datetime({ message: 'Deadline must be a valid ISO date string' }),
      officialUrl: optionalUrl,
      applicationUrl: optionalUrl,
      status: z.enum(['DRAFT', 'PUBLISHED', 'CLOSED', 'CANCELLED']).default('DRAFT'),
      featured: z.boolean().default(false),
      categoryIds: z.array(z.string().uuid('Category ID must be a valid UUID')).min(1, 'At least one category is required'),
      educationLevelIds: z
        .array(z.string().uuid('Education level ID must be a valid UUID'))
        .min(1, 'At least one education level is required'),
      locationIds: z
        .array(z.string().uuid('Location ID must be a valid UUID'))
        .min(1, 'At least one location is required'),
    })
    .refine(
      (data) => {
        if (data.applicationStart && data.deadline) {
          return new Date(data.applicationStart) <= new Date(data.deadline);
        }
        return true;
      },
      {
        message: 'Application start date cannot be after the deadline date',
        path: ['applicationStart'],
      }
    ),
});

export const updateJobSchema = z.object({
  params: z.object({
    id: z.string().uuid('Job ID must be a valid UUID'),
  }),
  body: z
    .object({
      title: z.string().min(3).max(255).optional(),
      slug: z.string().optional(),
      organizationId: z.string().uuid().optional(),
      description: z.string().min(10).optional(),
      responsibilities: z.string().optional().nullable(),
      requirements: z.string().optional().nullable(),
      eligibility: z.string().optional().nullable(),
      applicationProcess: z.string().optional().nullable(),
      vacancy: z.number().int().positive().optional().nullable(),
      salary: z.string().max(100).optional().nullable(),
      experience: z.string().max(200).optional().nullable(),
      ageLimit: z.string().max(100).optional().nullable(),
      gender: z.string().max(50).optional().nullable(),
      applicationFee: z.string().max(100).optional().nullable(),
      publishedAt: z.string().datetime().optional().nullable(),
      applicationStart: z.string().datetime().optional().nullable(),
      deadline: z.string().datetime().optional(),
      officialUrl: optionalUrl,
      applicationUrl: optionalUrl,
      status: z.enum(['DRAFT', 'PUBLISHED', 'CLOSED', 'CANCELLED']).optional(),
      featured: z.boolean().optional(),
      categoryIds: z.array(z.string().uuid()).min(1).optional(),
      educationLevelIds: z.array(z.string().uuid()).min(1).optional(),
      locationIds: z.array(z.string().uuid()).min(1).optional(),
    })
    .refine(
      (data) => {
        if (data.applicationStart && data.deadline) {
          return new Date(data.applicationStart) <= new Date(data.deadline);
        }
        return true;
      },
      {
        message: 'Application start date cannot be after the deadline date',
        path: ['applicationStart'],
      }
    ),
});

export const getJobByIdOrSlugSchema = z.object({
  params: z.object({
    identifier: z.string().min(1, 'Identifier is required'),
  }),
});
