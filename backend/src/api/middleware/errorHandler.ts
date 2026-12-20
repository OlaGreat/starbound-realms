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
  const status = err.statusCode ?? 500;
  const statusCode = Number.isInteger(status) && status >= 400 && status < 600 ? status : 500;
  const message = err.message || 'Internal server error';
  const isProduction = process.env.NODE_ENV === 'production';

  log('error', message, { statusCode, requestId: _req.header('x-request-id') });

  const publicMessage = statusCode >= 500 && isProduction ? 'Internal server error' : message;

  res.status(statusCode).json({
    error: publicMessage,
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
  });
}
