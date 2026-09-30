export type UserRole = 'USER' | 'EDITOR' | 'ADMIN';

export type JobStatusType = 'DRAFT' | 'PUBLISHED' | 'CLOSED' | 'CANCELLED';

export type AttachmentTypeValue = 'CIRCULAR' | 'IMAGE' | 'NOTICE' | 'OTHER';

export type ApplicationStatusType =
  | 'SAVED'
  | 'APPLIED'
  | 'EXAM_SCHEDULED'
  | 'EXAM_COMPLETED'
  | 'RESULT_PUBLISHED'
  | 'SELECTED'
  | 'REJECTED';

export interface AuthUser {
  id: string;
  email: string;
  role: UserRole;
  name: string;
}

export interface PaginationParams {
  page: number;
  limit: number;
  skip: number;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ApiResponse<T = unknown> {
  success: boolean;
  message?: string;
  data?: T;
  pagination?: PaginationMeta;
  errors?: Record<string, string> | unknown[];
}

export interface TokenPayload {
  userId: string;
  email: string;
  role: UserRole;
  name: string;
}
