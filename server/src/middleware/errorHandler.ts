import { Request, Response, NextFunction } from 'express';
import { logger } from '@/config/logger';

export interface AppError extends Error {
  statusCode?: number;
  isOperational?: boolean;
  code?: string;
}

export const createError = (
  message: string,
  statusCode: number = 500,
  code?: string
): AppError => {
  const error = new Error(message) as AppError;
  error.statusCode = statusCode;
  error.isOperational = true;
  error.code = code;
  return error;
};

export const notFoundHandler = (
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  next(createError(`无法找到 ${req.method} ${req.originalUrl}`, 404, 'NOT_FOUND'));
};

export const errorHandler = (
  error: AppError,
  req: Request,
  res: Response,
  _next: NextFunction
): void => {
  let statusCode = error.statusCode || 500;
  let message = error.message;

  if (!error.isOperational) {
    logger.error('Unexpected error:', error);
    if (process.env.NODE_ENV === 'production') {
      message = '服务器内部错误';
      statusCode = 500;
    }
  } else {
    logger.warn(`Operational error: ${message}`, {
      statusCode,
      code: error.code,
      path: req.originalUrl,
      method: req.method,
      userId: req.user?.userId,
    });
  }

  res.status(statusCode).json({
    error: message,
    code: error.code,
    ...(process.env.NODE_ENV === 'development' && { stack: error.stack }),
  });
};

export const asyncHandler = (
  fn: (req: Request, res: Response, next: NextFunction) => Promise<any>
) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
};
