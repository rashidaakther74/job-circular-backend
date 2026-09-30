import { Request, Response, NextFunction } from 'express';
import { Prisma } from '@prisma/client';
import { AppError } from '../utils/errors';
import { env } from '../config/env';
import { sendError } from '../utils/response';

export const errorHandler = (
  err: Error,
  _req: Request,
  res: Response,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  _next: NextFunction
): void => {
  // Handle Known Custom App Errors
  if (err instanceof AppError) {
    sendError(res, err.message, err.statusCode, err.errors);
    return;
  }

  // Handle Prisma Database Errors
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    switch (err.code) {
      case 'P2002': {
        const target = (err.meta?.target as string[])?.join(', ') || 'resource';
        sendError(res, `Duplicate field value entered for ${target}. Must be unique.`, 409);
        return;
      }
      case 'P2025':
        sendError(res, 'Requested record was not found.', 404);
        return;
      case 'P2003':
        sendError(res, 'Foreign key constraint failed. Related record does not exist.', 400);
        return;
      default:
        sendError(
          res,
          env.NODE_ENV === 'production' ? 'Database operation error' : `Database error: ${err.message}`,
          400
        );
        return;
    }
  }

  if (err instanceof Prisma.PrismaClientValidationError) {
    sendError(
      res,
      env.NODE_ENV === 'production' ? 'Database query validation error' : err.message,
      400
    );
    return;
  }

  // Handle standard SyntaxError (e.g. malformed JSON in body)
  if (err instanceof SyntaxError && 'status' in err && (err as { status: number }).status === 400) {
    sendError(res, 'Malformed JSON payload received', 400);
    return;
  }

  // Generic Unhandled / Internal Errors
  console.error('💥 Unhandled Internal Error:', err);

  const message =
    env.NODE_ENV === 'production'
      ? 'An unexpected internal server error occurred'
      : err.message || 'Internal Server Error';

  sendError(res, message, 500);
};
