import { describe, it, expect } from 'vitest';
import {
  sanitizeKeyword,
  updatePreferencesSchema,
  addKeywordSchema,
  removeKeywordSchema,
  categoryIdParamSchema,
} from '../src/validations/preference.schema';

describe('Preference Validations & Sanitization', () => {
  const validUuid1 = '123e4567-e89b-12d3-a456-426614174000';
  const validUuid2 = '223e4567-e89b-12d3-a456-426614174001';

  describe('sanitizeKeyword', () => {
    it('trims leading and trailing whitespace', () => {
      expect(sanitizeKeyword('   Software Engineer   ')).toBe('Software Engineer');
    });

    it('collapses multiple internal whitespace characters into single space', () => {
      expect(sanitizeKeyword('Government    Bank      Officer')).toBe('Government Bank Officer');
    });

    it('strips invisible null-bytes and ASCII control characters', () => {
      expect(sanitizeKeyword('Software\u0000 Engineer\u001F')).toBe('Software Engineer');
    });
  });

  describe('updatePreferencesSchema', () => {
    it('accepts valid categoryIds and keywords', () => {
      const payload = {
        body: {
          categoryIds: [validUuid1, validUuid2],
          keywords: ['Bank Job', 'BCS Cadre', 'Software Developer'],
        },
      };

      const result = updatePreferencesSchema.safeParse(payload);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.body.categoryIds).toEqual([validUuid1, validUuid2]);
        expect(result.data.body.keywords).toEqual([
          'Bank Job',
          'BCS Cadre',
          'Software Developer',
        ]);
      }
    });

    it('deduplicates categoryIds array automatically', () => {
      const payload = {
        body: {
          categoryIds: [validUuid1, validUuid1, validUuid2, validUuid2],
        },
      };

      const result = updatePreferencesSchema.safeParse(payload);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.body.categoryIds).toEqual([validUuid1, validUuid2]);
      }
    });

    it('deduplicates keywords case-insensitively while preserving original casing', () => {
      const payload = {
        body: {
          keywords: ['Engineer', 'engineer', 'ENGINEER', 'Teacher', 'teacher', 'Doctor'],
        },
      };

      const result = updatePreferencesSchema.safeParse(payload);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.body.keywords).toEqual(['Engineer', 'Teacher', 'Doctor']);
      }
    });

    it('defaults to empty arrays when categories or keywords are omitted', () => {
      const payload = { body: {} };
      const result = updatePreferencesSchema.safeParse(payload);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.body.categoryIds).toEqual([]);
        expect(result.data.body.keywords).toEqual([]);
      }
    });

    it('rejects invalid UUIDs in categoryIds', () => {
      const payload = {
        body: {
          categoryIds: ['not-a-valid-uuid'],
        },
      };

      const result = updatePreferencesSchema.safeParse(payload);
      expect(result.success).toBe(false);
    });

    it('rejects more than 30 categories', () => {
      const manyCategories = Array.from(
        { length: 31 },
        () => '123e4567-e89b-12d3-a456-426614174000'
      );
      const payload = {
        body: {
          categoryIds: manyCategories,
        },
      };

      const result = updatePreferencesSchema.safeParse(payload);
      expect(result.success).toBe(false);
    });

    it('rejects keywords with less than 2 characters', () => {
      const payload = {
        body: {
          keywords: ['A'],
        },
      };

      const result = updatePreferencesSchema.safeParse(payload);
      expect(result.success).toBe(false);
    });

    it('rejects keywords longer than 60 characters', () => {
      const payload = {
        body: {
          keywords: ['a'.repeat(61)],
        },
      };

      const result = updatePreferencesSchema.safeParse(payload);
      expect(result.success).toBe(false);
    });

    it('rejects more than 50 keywords', () => {
      const manyKeywords = Array.from({ length: 51 }, (_, i) => `Keyword ${i + 1}`);
      const payload = {
        body: {
          keywords: manyKeywords,
        },
      };

      const result = updatePreferencesSchema.safeParse(payload);
      expect(result.success).toBe(false);
    });
  });

  describe('addKeywordSchema', () => {
    it('accepts valid keyword and sanitizes whitespace', () => {
      const payload = {
        body: {
          keyword: '   Senior   Programmer   ',
        },
      };

      const result = addKeywordSchema.safeParse(payload);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.body.keyword).toBe('Senior Programmer');
      }
    });

    it('rejects empty or whitespace-only keyword', () => {
      const payload = {
        body: {
          keyword: '   ',
        },
      };

      const result = addKeywordSchema.safeParse(payload);
      expect(result.success).toBe(false);
    });

    it('rejects keyword longer than 60 characters', () => {
      const payload = {
        body: {
          keyword: 'x'.repeat(61),
        },
      };

      const result = addKeywordSchema.safeParse(payload);
      expect(result.success).toBe(false);
    });
  });

  describe('removeKeywordSchema', () => {
    it('accepts valid keyword to remove', () => {
      const payload = {
        body: {
          keyword: '  Bank Officer  ',
        },
      };

      const result = removeKeywordSchema.safeParse(payload);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.body.keyword).toBe('Bank Officer');
      }
    });

    it('rejects empty keyword string', () => {
      const payload = {
        body: {
          keyword: '',
        },
      };

      const result = removeKeywordSchema.safeParse(payload);
      expect(result.success).toBe(false);
    });
  });

  describe('categoryIdParamSchema', () => {
    it('accepts valid UUID parameter', () => {
      const payload = {
        params: {
          categoryId: validUuid1,
        },
      };

      const result = categoryIdParamSchema.safeParse(payload);
      expect(result.success).toBe(true);
    });

    it('rejects non-UUID parameter', () => {
      const payload = {
        params: {
          categoryId: 'invalid-category-id',
        },
      };

      const result = categoryIdParamSchema.safeParse(payload);
      expect(result.success).toBe(false);
    });
  });
});
