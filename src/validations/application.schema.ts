import { z } from 'zod';

export const createApplicationSchema = z.object({
  body: z.object({
    jobId: z.string().uuid('Job ID must be a valid UUID'),
    status: z
      .enum([
        'SAVED',
        'APPLIED',
        'EXAM_SCHEDULED',
        'EXAM_COMPLETED',
        'RESULT_PUBLISHED',
        'SELECTED',
        'REJECTED',
      ])
      .default('SAVED'),
    notes: z.string().max(2000).optional().nullable(),
    examDate: z.string().datetime({ message: 'Exam date must be a valid ISO datetime' }).optional().nullable(),
  }),
});

export const updateApplicationSchema = z.object({
  params: z.object({
    id: z.string().uuid('Application ID must be a valid UUID'),
  }),
  body: z.object({
    status: z
      .enum([
        'SAVED',
        'APPLIED',
        'EXAM_SCHEDULED',
        'EXAM_COMPLETED',
        'RESULT_PUBLISHED',
        'SELECTED',
        'REJECTED',
      ])
      .optional(),
    notes: z.string().max(2000).optional().nullable(),
    examDate: z.string().datetime({ message: 'Exam date must be a valid ISO datetime' }).optional().nullable(),
  }),
});
