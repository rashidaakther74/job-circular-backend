import { describe, it, expect } from 'vitest';
import { encryptCredential, decryptCredential } from '../src/utils/crypto';
import {
  createApplicationSchema,
  updateApplicationSchema,
} from '../src/validations/application.schema';

describe('Application Credentials & Encryption', () => {
  it('encrypts and successfully decrypts portal password', () => {
    const originalPassword = 'SecretTeletalkPass!2026';
    const encrypted = encryptCredential(originalPassword);

    expect(encrypted).not.toBe(originalPassword);
    expect(encrypted.split(':').length).toBe(3); // iv:authTag:cipherHex

    const decrypted = decryptCredential(encrypted);
    expect(decrypted).toBe(originalPassword);
  });

  it('produces different ciphertexts for the same password due to random IV', () => {
    const password = 'MyPassword123';
    const cipher1 = encryptCredential(password);
    const cipher2 = encryptCredential(password);

    expect(cipher1).not.toBe(cipher2);
    expect(decryptCredential(cipher1)).toBe(password);
    expect(decryptCredential(cipher2)).toBe(password);
  });

  it('correctly handles Unicode / Bengali characters in credentials', () => {
    const passwordWithBengali = 'চাকরি_পাসওয়ার্ড_২০২৬#Secret';
    const encrypted = encryptCredential(passwordWithBengali);
    const decrypted = decryptCredential(encrypted);

    expect(decrypted).toBe(passwordWithBengali);
  });

  it('handles null, undefined, or empty credentials gracefully', () => {
    expect(encryptCredential('')).toBe('');
    expect(decryptCredential(null)).toBeNull();
    expect(decryptCredential(undefined)).toBeNull();
  });

  it('handles corrupted ciphertext safely without crashing', () => {
    const corrupted = 'invalid:tampered:1234abcd';
    const result = decryptCredential(corrupted);
    expect(result).toBeNull();
  });
});

describe('Application Validation Schemas', () => {
  const validUuid = '123e4567-e89b-12d3-a456-426614174000';

  describe('createApplicationSchema', () => {
    it('passes with all extended application tracking fields', () => {
      const valid = {
        body: {
          jobId: validUuid,
          status: 'APPLIED',
          applicationUsername: 'BPSC-TEL-98210',
          applicationPassword: 'PortalPassword123',
          rollNumber: '891024',
          admitCardUrl: 'https://teletalk.com.bd/admit/891024.pdf',
          paymentTrxId: '9K201FA89',
          notes: 'Paid via bKash. Preferred center: Dhaka.',
          examDate: '2026-11-15T09:00:00.000Z',
        },
      };

      const result = createApplicationSchema.safeParse(valid);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.body.applicationUsername).toBe('BPSC-TEL-98210');
        expect(result.data.body.admitCardUrl).toBe('https://teletalk.com.bd/admit/891024.pdf');
        expect(result.data.body.status).toBe('APPLIED');
      }
    });

    it('supports all valid application statuses', () => {
      const statuses = [
        'SAVED',
        'APPLIED',
        'EXAM_SCHEDULED',
        'EXAM_COMPLETED',
        'RESULT_PUBLISHED',
        'SELECTED',
        'REJECTED',
      ];

      for (const status of statuses) {
        const payload = {
          body: {
            jobId: validUuid,
            status,
          },
        };
        const result = createApplicationSchema.safeParse(payload);
        expect(result.success).toBe(true);
      }
    });

    it('rejects invalid application status', () => {
      const invalid = {
        body: {
          jobId: validUuid,
          status: 'INVALID_STATUS',
        },
      };

      const result = createApplicationSchema.safeParse(invalid);
      expect(result.success).toBe(false);
    });

    it('transforms empty strings to null for optional fields', () => {
      const validWithEmptyStrings = {
        body: {
          jobId: validUuid,
          applicationUsername: '',
          applicationPassword: '',
          admitCardUrl: '',
          rollNumber: '',
          paymentTrxId: '',
          examDate: '',
        },
      };

      const result = createApplicationSchema.safeParse(validWithEmptyStrings);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.body.applicationUsername).toBeNull();
        expect(result.data.body.admitCardUrl).toBeNull();
        expect(result.data.body.rollNumber).toBeNull();
        expect(result.data.body.examDate).toBeNull();
      }
    });

    it('fails when admitCardUrl is not a valid URL', () => {
      const invalid = {
        body: {
          jobId: validUuid,
          admitCardUrl: 'not-a-valid-url',
        },
      };

      const result = createApplicationSchema.safeParse(invalid);
      expect(result.success).toBe(false);
    });

    it('fails when jobId is not a valid UUID', () => {
      const invalid = {
        body: {
          jobId: 'not-a-uuid',
        },
      };

      const result = createApplicationSchema.safeParse(invalid);
      expect(result.success).toBe(false);
    });
  });

  describe('updateApplicationSchema', () => {
    it('passes for valid partial update', () => {
      const valid = {
        params: { id: validUuid },
        body: {
          status: 'EXAM_SCHEDULED',
          rollNumber: 'ROLL-102948',
          admitCardUrl: 'https://bpsc.gov.bd/download-admit',
          examDate: '2026-12-01T10:00:00.000Z',
        },
      };

      const result = updateApplicationSchema.safeParse(valid);
      expect(result.success).toBe(true);
    });

    it('passes when clearing fields with null or empty string', () => {
      const validClear = {
        params: { id: validUuid },
        body: {
          applicationPassword: '',
          admitCardUrl: '',
          rollNumber: '',
          paymentTrxId: '',
        },
      };

      const result = updateApplicationSchema.safeParse(validClear);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.body.applicationPassword).toBeNull();
        expect(result.data.body.admitCardUrl).toBeNull();
        expect(result.data.body.rollNumber).toBeNull();
      }
    });

    it('fails when id param is invalid UUID', () => {
      const invalid = {
        params: { id: 'invalid-id' },
        body: {
          status: 'SELECTED',
        },
      };

      const result = updateApplicationSchema.safeParse(invalid);
      expect(result.success).toBe(false);
    });
  });
});
