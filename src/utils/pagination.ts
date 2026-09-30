import { PaginationMeta, PaginationParams } from '../types';

export const DEFAULT_PAGE = 1;
export const DEFAULT_LIMIT = 20;
export const MAX_LIMIT = 100;

export interface RawPaginationQuery {
  page?: string | number;
  limit?: string | number;
}

export const getPaginationParams = (query: RawPaginationQuery): PaginationParams => {
  let page = typeof query.page === 'string' ? parseInt(query.page, 10) : Number(query.page);
  let limit = typeof query.limit === 'string' ? parseInt(query.limit, 10) : Number(query.limit);

  if (isNaN(page) || page < 1) {
    page = DEFAULT_PAGE;
  }

  if (isNaN(limit) || limit < 1) {
    limit = DEFAULT_LIMIT;
  } else if (limit > MAX_LIMIT) {
    limit = MAX_LIMIT;
  }

  const skip = (page - 1) * limit;

  return { page, limit, skip };
};

export const formatPagination = (
  total: number,
  page: number,
  limit: number
): PaginationMeta => {
  const totalPages = Math.ceil(total / limit) || 1;
  return {
    page,
    limit,
    total,
    totalPages,
  };
};
