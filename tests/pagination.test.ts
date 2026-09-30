import { describe, it, expect } from 'vitest';
import { getPaginationParams, formatPagination } from '../src/utils/pagination';

describe('Pagination Utility', () => {
  it('returns default page and limit when empty query is provided', () => {
    const result = getPaginationParams({});
    expect(result).toEqual({
      page: 1,
      limit: 20,
      skip: 0,
    });
  });

  it('correctly calculates skip for custom page and limit', () => {
    const result = getPaginationParams({ page: '3', limit: '15' });
    expect(result).toEqual({
      page: 3,
      limit: 15,
      skip: 30,
    });
  });

  it('caps limit at MAX_LIMIT (100)', () => {
    const result = getPaginationParams({ page: 1, limit: 500 });
    expect(result.limit).toBe(100);
  });

  it('handles negative or invalid values gracefully', () => {
    const result = getPaginationParams({ page: '-5', limit: 'abc' });
    expect(result.page).toBe(1);
    expect(result.limit).toBe(20);
    expect(result.skip).toBe(0);
  });

  it('formats pagination metadata properly', () => {
    const meta = formatPagination(95, 2, 20);
    expect(meta).toEqual({
      page: 2,
      limit: 20,
      total: 95,
      totalPages: 5,
    });
  });
});
