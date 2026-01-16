import { Request, Response, NextFunction } from 'express';
import { StatusCodes } from 'http-status-codes';
import { logger } from '../utils/logger';
import { Prisma } from '@prisma/client';

export interface AppError extends Error {
  statusCode?: number;
  isOperational?: boolean;
  code?: string;
}

export class ApiError extends Error implements AppError {
  statusCode: number;
  isOperational: boolean;
  code?: string;

  constructor(statusCode: number, message: string, isOperational = true, code?: string) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = isOperational;
    this.code = code;
    
    // Maintains proper stack trace for where our error was thrown (only available on V8)
    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, this.constructor);
    }
  }

  static badRequest(message: string, code?: string) {
    return new ApiError(StatusCodes.BAD_REQUEST, message, true, code);
  }

  static unauthorized(message: string = 'Authentication required', code?: string) {
    return new ApiError(StatusCodes.UNAUTHORIZED, message, true, code);
  }

  static forbidden(message: string = 'Permission denied', code?: string) {
    return new ApiError(StatusCodes.FORBIDDEN, message, true, code);
  }

  static notFound(message: string = 'Resource not found', code?: string) {
    return new ApiError(StatusCodes.NOT_FOUND, message, true, code);
  }

  static conflict(message: string, code?: string) {
    return new ApiError(StatusCodes.CONFLICT, message, true, code);
  }

  static tooManyRequests(message: string = 'Too many requests', code?: string) {
    return new ApiError(StatusCodes.TOO_MANY_REQUESTS, message, true, code);
  }

  static internal(message: string = 'Internal server error', code?: string) {
    return new ApiError(StatusCodes.INTERNAL_SERVER_ERROR, message, true, code);
  }
}

// Error handling middleware
export const errorHandler = (
  err: AppError,
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  // Default error
  let error = err;
  let { statusCode } = error;

  // Handle Prisma errors
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    handlePrismaError(err, res);
    return;
  }

  if (err instanceof Prisma.PrismaClientValidationError) {
    res.status(StatusCodes.BAD_REQUEST).json({
      error: 'Validation error',
      message: 'Invalid data provided',
      details: err.message,
    });
    return;
  }

  if (err instanceof Prisma.PrismaClientUnknownRequestError) {
    res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
      error: 'Database error',
      message: 'An unexpected database error occurred',
    });
    return;
  }

  if (err instanceof Prisma.PrismaClientInitializationError) {
    res.status(StatusCodes.SERVICE_UNAVAILABLE).json({
      error: 'Database unavailable',
      message: 'Database connection failed',
    });
    return;
  }

  if (err instanceof Prisma.PrismaClientRustPanicError) {
    logger.error('Prisma Client Rust Panic', { error: err.message });
    res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
      error: 'Database error',
      message: 'A critical database error occurred',
    });
    return;
  }

  // Handle JWT errors
  if (err.name === 'JsonWebTokenError') {
    res.status(StatusCodes.UNAUTHORIZED).json({
      error: 'Invalid token',
      message: 'The provided token is invalid',
    });
    return;
  }

  if (err.name === 'TokenExpiredError') {
    res.status(StatusCodes.UNAUTHORIZED).json({
      error: 'Token expired',
      message: 'The provided token has expired',
    });
    return;
  }

  // Handle Zod validation errors
  if (err.name === 'ZodError') {
    res.status(StatusCodes.BAD_REQUEST).json({
      error: 'Validation error',
      message: 'Invalid input data',
      details: err.errors,
    });
    return;
  }

  // Handle standard errors
  if (!statusCode) {
    statusCode = StatusCodes.INTERNAL_SERVER_ERROR;
  }

  // Prevent sending errors in production
  const isProduction = process.env.NODE_ENV === 'production';
  const message = isProduction && !error.isOperational
    ? 'Something went wrong'
    : error.message;

  // Log error
  if (statusCode >= 500) {
    logger.error('Internal server error', {
      error: error.message,
      stack: error.stack,
      path: req.path,
      method: req.method,
    });
  } else if (statusCode >= 400) {
    logger.warn('Client error', {
      error: error.message,
      path: req.path,
      method: req.method,
      statusCode,
    });
  }

  // Send error response
  res.status(statusCode).json({
    error: error.message,
    message,
    ...(isProduction ? {} : { stack: error.stack }),
  });
};

// Handle Prisma-specific errors
function handlePrismaError(error: Prisma.PrismaClientKnownRequestError, res: Response) {
  switch (error.code) {
    case 'P2002': // Unique constraint violation
      res.status(StatusCodes.CONFLICT).json({
        error: 'Unique constraint violation',
        message: 'A record with this value already exists',
        fields: error.meta?.target,
      });
      break;

    case 'P2010': // Raw query failed
      res.status(StatusCodes.BAD_REQUEST).json({
        error: 'Query failed',
        message: 'The database query failed',
        details: error.meta?.message,
      });
      break;

    case 'P2025': // Record not found
      res.status(StatusCodes.NOT_FOUND).json({
        error: 'Record not found',
        message: 'The requested record was not found',
      });
      break;

    case 'P2003': // Foreign key constraint failed
      res.status(StatusCodes.BAD_REQUEST).json({
        error: 'Foreign key constraint failed',
        message: 'Referenced record does not exist',
      });
      break;

    default:
      logger.error('Unhandled Prisma error', {
        code: error.code,
        message: error.message,
        meta: error.meta,
      });
      res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
        error: 'Database error',
        message: 'A database error occurred',
        code: error.code,
      });
      break;
  }
}

// Catch async errors
export const catchAsync = (
  fn: (req: Request, res: Response, next: NextFunction) => Promise<any>
) => {
  return (req: Request, res: Response, next: NextFunction) => {
    fn(req, res, next).catch(next);
  };
};

// Error classes for common scenarios
export class ValidationError extends ApiError {
  constructor(message: string, code?: string) {
    super(StatusCodes.BAD_REQUEST, message, true, code || 'VALIDATION_ERROR');
  }
}

export class AuthenticationError extends ApiError {
  constructor(message: string = 'Authentication required', code?: string) {
    super(StatusCodes.UNAUTHORIZED, message, true, code || 'AUTHENTICATION_ERROR');
  }
}

export class AuthorizationError extends ApiError {
  constructor(message: string = 'Permission denied', code?: string) {
    super(StatusCodes.FORBIDDEN, message, true, code || 'AUTHORIZATION_ERROR');
  }
}

export class NotFoundError extends ApiError {
  constructor(resource: string = 'Resource', code?: string) {
    super(StatusCodes.NOT_FOUND, `${resource} not found`, true, code || 'NOT_FOUND');
  }
}

export class ConflictError extends ApiError {
  constructor(message: string = 'Resource conflict', code?: string) {
    super(StatusCodes.CONFLICT, message, true, code || 'CONFLICT');
  }
}

export class RateLimitError extends ApiError {
  constructor(message: string = 'Too many requests', code?: string) {
    super(StatusCodes.TOO_MANY_REQUESTS, message, true, code || 'RATE_LIMIT_EXCEEDED');
  }
}

// Not found handler
export const notFoundHandler = (req: Request, res: Response): void => {
  res.status(StatusCodes.NOT_FOUND).json({
    error: 'Not found',
    message: `The requested endpoint ${req.path} does not exist`,
    method: req.method,
  });
};
