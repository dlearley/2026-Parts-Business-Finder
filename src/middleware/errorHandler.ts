import { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import logger from '../utils/logger';

export interface ApiError extends Error {
  statusCode?: number;
  isOperational?: boolean;
  details?: any;
}

export class AppError extends Error implements ApiError {
  statusCode: number;
  isOperational: boolean;
  details?: any;

  constructor(message: string, statusCode: number = 500, isOperational: boolean = true, details?: any) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = isOperational;
    this.details = details;

    Error.captureStackTrace(this, this.constructor);
  }
}

export const errorHandler = (
  err: Error | ApiError,
  req: Request,
  res: Response,
  next: NextFunction
) => {
  let error = err;

  // Handle Zod validation errors
  if (err instanceof ZodError) {
    const validationErrors = err.errors.map(e => ({
      field: e.path.join('.'),
      message: e.message,
    }));
    error = new AppError('Validation failed', 400, true, validationErrors);
  }

  // Handle Stripe errors
  if (err.name === 'StripeCardError') {
    error = new AppError(err.message, 400, true);
  } else if (err.name === 'StripeRateLimitError') {
    error = new AppError('Too many requests to payment provider', 429, true);
  } else if (err.name === 'StripeInvalidRequestError') {
    error = new AppError(err.message, 400, true);
  } else if (err.name === 'StripeAPIError') {
    error = new AppError('Payment provider error', 500, false);
  } else if (err.name === 'StripeConnectionError') {
    error = new AppError('Payment provider connection error', 503, false);
  } else if (err.name === 'StripeAuthenticationError') {
    error = new AppError('Payment provider authentication error', 500, false);
  }

  // Default error values
  const statusCode = (error as ApiError).statusCode || 500;
  const isOperational = (error as ApiError).isOperational || false;
  const details = (error as ApiError).details;

  // Log error
  if (!isOperational) {
    logger.error('Unexpected error:', {
      error: error.message,
      stack: error.stack,
      path: req.path,
      method: req.method,
      body: req.body,
    });
  } else {
    logger.warn('Operational error:', {
      error: error.message,
      path: req.path,
      method: req.method,
    });
  }

  // Send error response
  res.status(statusCode).json({
    success: false,
    error: {
      message: error.message,
      ...(details && { details }),
      ...(process.env.NODE_ENV === 'development' && !isOperational && { stack: error.stack }),
    },
  });
};
