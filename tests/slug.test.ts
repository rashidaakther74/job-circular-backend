import { describe, it, expect } from 'vitest';
import { generateSlug, createUniqueSlug } from '../src/utils/slug';

describe('Slug Utility', () => {
  it('generates clean URL slug from English text', () => {
    const slug = generateSlug('Senior Software Engineer (Node.js & React)');
    expect(slug).toBe('senior-software-engineer-nodejs-react');
  });

  it('handles Bengali unicode text in slug generation', () => {
    const slug = generateSlug('বাংলাদেশ ব্যাংক সহকারী পরিচালক ২০২৬');
    expect(slug).toBe('বাংলাদেশ-ব্যাংক-সহকারী-পরিচালক-২০২৬');
  });

  it('removes trailing and duplicate hyphens', () => {
    const slug = generateSlug('---Special---Job---Title---');
    expect(slug).toBe('special-job-title');
  });

  it('creates unique incremented slug when collision exists', async () => {
    const existingSlugs = new Set(['bcs-officer', 'bcs-officer-1', 'bcs-officer-2']);
    const checkExists = async (s: string) => existingSlugs.has(s);

    const uniqueSlug = await createUniqueSlug('BCS Officer', checkExists);
    expect(uniqueSlug).toBe('bcs-officer-3');
  });
});
