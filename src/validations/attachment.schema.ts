import { z } from 'zod';

export const createAttachmentSchema = z.object({
  params: z.object({
    jobId: z.string().uuid('Job ID must be a valid UUID'),
  }),
  body: z.object({
    type: z.enum(['CIRCULAR', 'IMAGE', 'NOTICE', 'OTHER']).default('CIRCULAR'),
    url: z.string().url('Attachment URL must be a valid URL'),
    title: z.string().min(2, 'Title must be at least 2 characters').max(200),
  }),
});

export const deleteAttachmentSchema = z.object({
  params: z.object({
    jobId: z.string().uuid('Job ID must be a valid UUID'),
    attachmentId: z.string().uuid('Attachment ID must be a valid UUID'),
  }),
});
