import { Response } from 'express';

// Consistent API response format used throughout the application

export function sendSuccess<T>(res: Response, data: T, message = 'Success', statusCode = 200) {
  return res.status(statusCode).json({
    success: true,
    message,
    data,
  });
}

export function sendError(res: Response, message: string, statusCode = 500, errors?: unknown) {
  return res.status(statusCode).json({
    success: false,
    message,
    errors: errors ?? null,
  });
}
