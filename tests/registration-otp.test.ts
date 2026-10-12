import { describe, it, expect } from 'vitest';
import {
  sendRegistrationOtpSchema,
  verifyRegistrationOtpSchema,
  registerSchema,
} from '../src/validations/auth.schema';

describe('Registration OTP & Verification Schemas', () => {
  describe('sendRegistrationOtpSchema', () => {
    it('passes for valid email input', () => {
      const valid = {
        body: {
          email: 'applicant@example.com',
        },
      };
      const result = sendRegistrationOtpSchema.safeParse(valid);
      expect(result.success).toBe(true);
    });

    it('fails for invalid email format', () => {
      const invalid = {
        body: {
          email: 'not-a-valid-email',
        },
      };
      const result = sendRegistrationOtpSchema.safeParse(invalid);
      expect(result.success).toBe(false);
    });

    it('rejects unexpected fields due to strict mode', () => {
      const invalid = {
        body: {
          email: 'applicant@example.com',
          extraField: 'hacker-payload',
        },
      };
      const result = sendRegistrationOtpSchema.safeParse(invalid);
      expect(result.success).toBe(false);
    });
  });

  describe('verifyRegistrationOtpSchema', () => {
    it('passes for valid 6-digit numeric OTP', () => {
      const valid = {
        body: {
          email: 'applicant@example.com',
          otp: '654321',
        },
      };
      const result = verifyRegistrationOtpSchema.safeParse(valid);
      expect(result.success).toBe(true);
    });

    it('fails for OTP with letters or special characters', () => {
      const invalid = {
        body: {
          email: 'applicant@example.com',
          otp: '12A45!',
        },
      };
      const result = verifyRegistrationOtpSchema.safeParse(invalid);
      expect(result.success).toBe(false);
    });

    it('fails for OTP of incorrect length', () => {
      const invalidShort = {
        body: {
          email: 'applicant@example.com',
          otp: '12345',
        },
      };
      expect(verifyRegistrationOtpSchema.safeParse(invalidShort).success).toBe(false);

      const invalidLong = {
        body: {
          email: 'applicant@example.com',
          otp: '1234567',
        },
      };
      expect(verifyRegistrationOtpSchema.safeParse(invalidLong).success).toBe(false);
    });
  });

  describe('registerSchema with verification token', () => {
    it('passes with registrationToken provided', () => {
      const valid = {
        body: {
          name: 'Shakib Khan',
          email: 'shakib@example.com',
          password: 'StrongPassword123#',
          registrationToken: 'valid-jwt-token-sample',
        },
      };
      const result = registerSchema.safeParse(valid);
      expect(result.success).toBe(true);
    });

    it('strictly rejects role privilege escalation attempts', () => {
      const malicious = {
        body: {
          name: 'Hacker',
          email: 'hacker@example.com',
          password: 'StrongPassword123#',
          role: 'ADMIN',
        },
      };
      const result = registerSchema.safeParse(malicious);
      expect(result.success).toBe(false);
    });
  });
});
