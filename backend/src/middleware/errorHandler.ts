import { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';

// Central error handler for all Express routes.
// Catches errors forwarded by asyncHandler or next(err) calls.
export function errorHandler(
  err: unknown,
  req: Request,
  res: Response,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  next: NextFunction
): void {
  if (err instanceof ZodError) {
    res.status(400).json({
      success: false,
      message: 'Validation error',
      errors: err.errors.map((e) => ({ field: e.path.join('.'), message: e.message })),
    });
    return;
  }

  if (err instanceof Error) {
    console.error(`[Error] ${err.message}`);
    res.status(500).json({
      success: false,
      message: err.message || 'Internal server error',
      errors: null,
    });
    return;
  }

  res.status(500).json({
    success: false,
    message: 'An unexpected error occurred',
    errors: null,
  });
}
