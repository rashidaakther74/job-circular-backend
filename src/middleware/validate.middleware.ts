import { Request, Response, NextFunction } from 'express';
import { AnyZodObject, ZodError } from 'zod';
import { ValidationError } from '../utils/errors';

export const validate =
  (schema: AnyZodObject) =>
  async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      const parsed = await schema.parseAsync({
        body: req.body,
        query: req.query,
        params: req.params,
      });

      // Assign parsed/transformed values back to request
      if (parsed.body) req.body = parsed.body;
      if (parsed.query) req.query = parsed.query;
      if (parsed.params) req.params = parsed.params;

      next();
    } catch (err: unknown) {
      if (err instanceof ZodError) {
        const formattedErrors: Record<string, string> = {};
        
        err.errors.forEach((issue) => {
          // Omit the top-level 'body'/'query'/'params' key from path for cleaner client responses if present
          const cleanPath = issue.path.length > 1 ? issue.path.slice(1).join('.') : issue.path.join('.');
          formattedErrors[cleanPath || 'general'] = issue.message;
        });

        next(new ValidationError('Validation failed', formattedErrors));
      } else {
        next(err);
      }
    }
  };
