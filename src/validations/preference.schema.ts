import { z } from 'zod';

// Helper to sanitize keyword strings: strip control characters, trim and collapse excess whitespace
export const sanitizeKeyword = (val: string): string =>
  val
    .replace(/[\u0000-\u001F\u007F-\u009F]/g, '')
    .trim()
    .replace(/\s+/g, ' ');

export const updatePreferencesSchema = z.object({
  body: z.object({
    categoryIds: z
      .array(z.string().uuid('Category ID must be a valid UUID'))
      .max(30, 'Cannot select more than 30 categories')
      .optional()
      .default([])
      .transform((ids) => Array.from(new Set(ids))),
    keywords: z
      .array(
        z
          .string()
          .transform(sanitizeKeyword)
          .pipe(
            z
              .string()
              .min(2, 'Keyword must be at least 2 characters long')
              .max(60, 'Keyword cannot exceed 60 characters')
          )
      )
      .max(50, 'Cannot save more than 50 keywords')
      .optional()
      .default([])
      .transform((keywords) => {
        // Deduplicate case-insensitively while preserving original casing of first occurrence
        const seen = new Set<string>();
        const uniqueKeywords: string[] = [];
        for (const kw of keywords) {
          const lower = kw.toLowerCase();
          if (!seen.has(lower) && kw.length >= 2) {
            seen.add(lower);
            uniqueKeywords.push(kw);
          }
        }
        return uniqueKeywords;
      }),
  }),
});

export const addKeywordSchema = z.object({
  body: z.object({
    keyword: z
      .string()
      .transform(sanitizeKeyword)
      .pipe(
        z
          .string()
          .min(2, 'Keyword must be at least 2 characters long')
          .max(60, 'Keyword cannot exceed 60 characters')
      ),
  }),
});

export const removeKeywordSchema = z.object({
  body: z.object({
    keyword: z
      .string()
      .transform(sanitizeKeyword)
      .pipe(z.string().min(1, 'Keyword is required')),
  }),
});

export const categoryIdParamSchema = z.object({
  params: z.object({
    categoryId: z.string().uuid('Category ID must be a valid UUID'),
  }),
});
