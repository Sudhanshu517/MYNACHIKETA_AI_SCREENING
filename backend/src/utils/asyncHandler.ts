import { Request, Response, NextFunction, RequestHandler } from 'express';

// Wraps async route handlers so we don't need try/catch in every controller.
// Errors are forwarded to the Express error handler middleware.
export function asyncHandler(fn: RequestHandler): RequestHandler {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}
