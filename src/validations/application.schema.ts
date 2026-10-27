import { z } from 'zod';

const optionalText = (max = 255) =>
  z
    .string()
    .max(max)
    .optional()
    .nullable()
    .transform((val) => (val === '' ? null : val));

const optionalUrl = z
  .string()
  .max(2000)
  .url('Admit Card Link must be a valid URL')
  .optional()
  .nullable()
  .or(z.literal(''))
  .transform((val) => (val === '' ? null : val));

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
    applicationUsername: optionalText(150),
    applicationPassword: optionalText(255),
    rollNumber: optionalText(150),
    admitCardUrl: optionalUrl,
    paymentTrxId: optionalText(150),
    notes: z.string().max(3000).optional().nullable(),
    examDate: z
      .string()
      .datetime({ message: 'Exam date must be a valid ISO datetime' })
      .optional()
      .nullable()
      .or(z.literal(''))
      .transform((val) => (val === '' ? null : val)),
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
    applicationUsername: optionalText(150),
    applicationPassword: optionalText(255),
    rollNumber: optionalText(150),
    admitCardUrl: optionalUrl,
    paymentTrxId: optionalText(150),
    notes: z.string().max(3000).optional().nullable(),
    examDate: z
      .string()
      .datetime({ message: 'Exam date must be a valid ISO datetime' })
      .optional()
      .nullable()
      .or(z.literal(''))
      .transform((val) => (val === '' ? null : val)),
  }),
});
