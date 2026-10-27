import { z } from 'zod';

export const pushSubscriptionSchema = z.object({
  body: z.object({
    endpoint: z.string().url('Endpoint must be a valid URL'),
    keys: z.object({
      p256dh: z.string().min(1, 'p256dh key is required'),
      auth: z.string().min(1, 'auth key is required'),
    }),
    userAgent: z.string().max(300).optional(),
  }),
});

export const unsubscribePushSchema = z.object({
  body: z.object({
    endpoint: z.string().url('Endpoint must be a valid URL'),
  }),
});

export const notificationIdParamSchema = z.object({
  params: z.object({
    id: z.string().uuid('Notification ID must be a valid UUID'),
  }),
});

export const notificationQuerySchema = z.object({
  query: z.object({
    page: z.string().regex(/^\d+$/, 'Page must be a positive integer').optional(),
    limit: z.string().regex(/^\d+$/, 'Limit must be a positive integer').optional(),
    unreadOnly: z
      .string()
      .optional()
      .transform((val) => val === 'true'),
  }),
});
