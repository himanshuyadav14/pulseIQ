/**
 * Zod Validation Middleware
 *
 * WHY THIS FILE EXISTS:
 * Instead of manually parsing + validating request data in every controller,
 * this middleware is bound to routes declaratively:
 *
 *   router.post('/users', validate(createUserSchema), controller.create);
 *
 * Benefits:
 *   1. Controllers receive pre-validated, correctly-typed data
 *   2. Validation errors are consistent (always AppError with details)
 *   3. Zod's `.parse()` coerces types (string "42" → number 42)
 *   4. Works on body, query, or params — configurable per route
 *
 * Schemas come from @pulseiq/shared-types, so frontend forms and backend
 * routes validate against the SAME schema — zero drift.
 */

import type { Request, Response, NextFunction } from 'express';
import type { ZodSchema } from 'zod';
import { ZodError } from 'zod';
import { AppError } from '../shared/errors/AppError.js';

type ValidationTarget = 'body' | 'query' | 'params';

/**
 * Creates a validation middleware for the specified request target.
 *
 * @param schema - Zod schema to validate against
 * @param target - Which part of the request to validate (default: 'body')
 *
 * @example
 * // Validate request body
 * router.post('/projects', validate(createProjectSchema), controller.create);
 *
 * @example
 * // Validate query parameters
 * router.get('/events', validate(listEventsQuerySchema, 'query'), controller.list);
 */
export function validate(schema: ZodSchema, target: ValidationTarget = 'body') {
  return (req: Request, _res: Response, next: NextFunction): void => {
    try {
      const parsed = schema.parse(req[target]);

      // Replace raw data with parsed (Zod coerces types, strips unknown keys)
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (req as any)[target] = parsed;

      next();
    } catch (error) {
      if (error instanceof ZodError) {
        const details = error.errors.map((e) => ({
          field: e.path.join('.'),
          message: e.message,
        }));
        next(AppError.badRequest('Validation failed', details));
        return;
      }
      next(error);
    }
  };
}
