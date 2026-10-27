import { describe, it, expect } from 'vitest';
import {
  pushSubscriptionSchema,
  unsubscribePushSchema,
  notificationIdParamSchema,
  notificationQuerySchema,
} from '../src/validations/notification.schema';
import { NotificationService } from '../src/services/notification.service';

describe('Notification Validation Schemas', () => {
  const validUuid = '123e4567-e89b-12d3-a456-426614174000';
  const validEndpoint = 'https://fcm.googleapis.com/fcm/send/sample-subscription-token-123';

  describe('pushSubscriptionSchema', () => {
    it('accepts a valid browser push subscription payload', () => {
      const payload = {
        body: {
          endpoint: validEndpoint,
          keys: {
            p256dh: 'BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QT9P04q8ioNxW1ec31U3GTU2Bp-eukOjIbF35DmnoY',
            auth: 'tBHItJI5svbpez7KI4CCXg',
          },
          userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0.0.0',
        },
      };

      const result = pushSubscriptionSchema.safeParse(payload);
      expect(result.success).toBe(true);
    });

    it('rejects an invalid endpoint URL', () => {
      const payload = {
        body: {
          endpoint: 'not-a-valid-url',
          keys: {
            p256dh: 'sample-p256dh',
            auth: 'sample-auth',
          },
        },
      };

      const result = pushSubscriptionSchema.safeParse(payload);
      expect(result.success).toBe(false);
    });

    it('rejects missing p256dh or auth keys', () => {
      const payload = {
        body: {
          endpoint: validEndpoint,
          keys: {
            p256dh: '',
            auth: '',
          },
        },
      };

      const result = pushSubscriptionSchema.safeParse(payload);
      expect(result.success).toBe(false);
    });
  });

  describe('unsubscribePushSchema', () => {
    it('accepts valid endpoint URL to unsubscribe', () => {
      const payload = {
        body: {
          endpoint: validEndpoint,
        },
      };

      const result = unsubscribePushSchema.safeParse(payload);
      expect(result.success).toBe(true);
    });

    it('rejects invalid endpoint URL', () => {
      const payload = {
        body: {
          endpoint: 'invalid-url',
        },
      };

      const result = unsubscribePushSchema.safeParse(payload);
      expect(result.success).toBe(false);
    });
  });

  describe('notificationIdParamSchema', () => {
    it('accepts valid UUID for notification ID', () => {
      const payload = {
        params: {
          id: validUuid,
        },
      };

      const result = notificationIdParamSchema.safeParse(payload);
      expect(result.success).toBe(true);
    });

    it('rejects invalid UUID', () => {
      const payload = {
        params: {
          id: 'invalid-uuid-string',
        },
      };

      const result = notificationIdParamSchema.safeParse(payload);
      expect(result.success).toBe(false);
    });
  });

  describe('notificationQuerySchema', () => {
    it('parses unreadOnly query flag correctly', () => {
      const payloadTrue = {
        query: {
          unreadOnly: 'true',
          page: '1',
          limit: '10',
        },
      };

      const resultTrue = notificationQuerySchema.safeParse(payloadTrue);
      expect(resultTrue.success).toBe(true);
      if (resultTrue.success) {
        expect(resultTrue.data.query.unreadOnly).toBe(true);
      }

      const payloadFalse = {
        query: {
          unreadOnly: 'false',
        },
      };

      const resultFalse = notificationQuerySchema.safeParse(payloadFalse);
      expect(resultFalse.success).toBe(true);
      if (resultFalse.success) {
        expect(resultFalse.data.query.unreadOnly).toBe(false);
      }
    });
  });
});

describe('NotificationService VAPID Configuration', () => {
  it('returns configured VAPID public key string', () => {
    const key = NotificationService.getVapidPublicKey();
    expect(typeof key).toBe('string');
    expect(key.length).toBeGreaterThan(20);
  });
});
