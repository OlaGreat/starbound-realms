import { Request, Response, NextFunction } from 'express';
import { log } from '../../logger';

export interface AppError extends Error {
  statusCode?: number;
}

export function errorHandler(
  err: AppError,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  const statusCode = err.statusCode || 500;
  const message = err.message || 'Internal server error';
  const isProduction = process.env.NODE_ENV === 'production';

  log('error', message, { statusCode, requestId: _req.header('x-request-id') });

  // 4xx messages are deliberate and safe to show. Unexpected 5xx messages can
  // carry internals (SQL errors, hostnames), so mask them in production while
  // still logging the original above.
  const publicMessage = statusCode >= 500 && isProduction ? 'Internal server error' : message;

  res.status(statusCode).json({
    error: publicMessage,
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
  });
}
