import { describe, it, expect } from 'vitest';
import { createJobSchema } from '../src/validations/job.schema';
import { registerSchema } from '../src/validations/auth.schema';

describe('Zod Validation Schemas', () => {
  describe('registerSchema', () => {
    it('passes for valid registration input', () => {
      const valid = {
        body: {
          name: 'Rahim Ahmed',
          email: 'rahim@example.com',
          password: 'SecurePassword123!',
        },
      };
      const result = registerSchema.safeParse(valid);
      expect(result.success).toBe(true);
    });

    it('fails when email is invalid format', () => {
      const invalid = {
        body: {
          name: 'Rahim',
          email: 'not-an-email',
          password: 'password123',
        },
      };
      const result = registerSchema.safeParse(invalid);
      expect(result.success).toBe(false);
    });

    it('fails when password is too short', () => {
      const invalid = {
        body: {
          name: 'Rahim',
          email: 'rahim@example.com',
          password: '123',
        },
      };
      const result = registerSchema.safeParse(invalid);
      expect(result.success).toBe(false);
    });
  });

  describe('createJobSchema', () => {
    it('fails when applicationStart is after deadline', () => {
      const invalid = {
        body: {
          title: 'Software Developer',
          organizationId: '123e4567-e89b-12d3-a456-426614174000',
          description: 'A comprehensive software developer role with great challenges.',
          deadline: '2026-10-01T00:00:00.000Z',
          applicationStart: '2026-10-05T00:00:00.000Z', // After deadline
          categoryIds: ['123e4567-e89b-12d3-a456-426614174001'],
          educationLevelIds: ['123e4567-e89b-12d3-a456-426614174002'],
          locationIds: ['123e4567-e89b-12d3-a456-426614174003'],
        },
      };
      const result = createJobSchema.safeParse(invalid);
      expect(result.success).toBe(false);
    });

    it('passes when applicationStart is before deadline', () => {
      const valid = {
        body: {
          title: 'Software Developer',
          organizationId: '123e4567-e89b-12d3-a456-426614174000',
          description: 'A comprehensive software developer role with great challenges.',
          deadline: '2026-10-15T00:00:00.000Z',
          applicationStart: '2026-10-01T00:00:00.000Z',
          categoryIds: ['123e4567-e89b-12d3-a456-426614174001'],
          educationLevelIds: ['123e4567-e89b-12d3-a456-426614174002'],
          locationIds: ['123e4567-e89b-12d3-a456-426614174003'],
        },
      };
      const result = createJobSchema.safeParse(valid);
      expect(result.success).toBe(true);
    });
  });
});
