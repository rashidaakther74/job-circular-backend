import { describe, it, expect } from 'vitest';
import { requireRole } from '../src/middleware/role.middleware';
import { Request, Response } from 'express';
import { ForbiddenError, UnauthorizedError } from '../src/utils/errors';

describe('Role Authorization Middleware', () => {
  it('calls next without error when user has required role', () => {
    const middleware = requireRole('ADMIN', 'EDITOR');
    const req = {
      user: { id: 'u1', email: 'admin@example.com', name: 'Admin', role: 'ADMIN' },
    } as unknown as Request;
    const res = {} as Response;

    let passedError: unknown = null;
    middleware(req, res, (err) => {
      passedError = err;
    });

    expect(passedError).toBeUndefined();
  });

  it('passes ForbiddenError when user has insufficient role', () => {
    const middleware = requireRole('ADMIN');
    const req = {
      user: { id: 'u2', email: 'user@example.com', name: 'Regular User', role: 'USER' },
    } as unknown as Request;
    const res = {} as Response;

    let passedError: unknown = null;
    middleware(req, res, (err) => {
      passedError = err;
    });

    expect(passedError).toBeInstanceOf(ForbiddenError);
  });

  it('passes UnauthorizedError when req.user is missing', () => {
    const middleware = requireRole('ADMIN');
    const req = {} as Request;
    const res = {} as Response;

    let passedError: unknown = null;
    middleware(req, res, (err) => {
      passedError = err;
    });

    expect(passedError).toBeInstanceOf(UnauthorizedError);
  });
});
