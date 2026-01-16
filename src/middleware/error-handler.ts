import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';

/**
 * Custom error class for validation errors
 */
export class ValidationError extends Error {
  public statusCode = 400;
  public code = 'VALIDATION_ERROR';
  public requestId?: string;

  constructor(
    message: string,
    requestId?: string,
    public details?: Record<string, any>
  ) {
    super(message);
    this.name = 'ValidationError';
    this.requestId = requestId;
  }
}

/**
 * Global error handler middleware
 */
export const errorHandlerMiddleware = (
  error: Error,
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  const requestId = req.id;
  
  // Log the error
  console.error('Request error:', {
    error: error.message,
    stack: error.stack,
    requestId,
    method: req.method,
    url: req.url,
    ip: req.ip
  });

  // Handle known error types
  if (error instanceof ValidationError) {
    const response = {
      success: false,
      error: {
        code: error.code,
        message: error.message,
        requestId,
        statusCode: error.statusCode,
        details: error.details
      },
      metadata: {
        requestId,
        timestamp: new Date().toISOString()
      }
    };

    res.status(error.statusCode).json(response);
    return;
  }

  // Handle Zod validation errors
  if (error.name === 'ZodError') {
    const zodError = error as any;
    const validationErrors = zodError.errors.map((err: any) => ({
      field: err.path.join('.'),
      message: err.message,
      received: err.received,
      code: err.code
    }));

    const response = {
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Request validation failed',
        requestId,
        statusCode: 400,
        details: {
          validationErrors
        }
      },
      metadata: {
        requestId,
        timestamp: new Date().toISOString()
      }
    };

    res.status(400).json(response);
    return;
  }

  // Handle Prisma errors
  if (error.name === 'PrismaClientKnownRequestError') {
    const prismaError = error as any;
    
    switch (prismaError.code) {
      case 'P2002':
        // Unique constraint violation
        const target = prismaError.meta?.target || 'unknown';
        const response = {
          success: false,
          error: {
            code: 'DUPLICATE_ERROR',
            message: `Resource with ${target.join(', ')} already exists`,
            requestId,
            statusCode: 409,
            details: {
              field: target,
              code: prismaError.code
            }
          },
          metadata: {
            requestId,
            timestamp: new Date().toISOString()
          }
        };
        res.status(409).json(response);
        return;
      
      case 'P2025':
        // Record not found
        const notFoundResponse = {
          success: false,
          error: {
            code: 'NOT_FOUND',
            message: 'Requested resource not found',
            requestId,
            statusCode: 404,
            details: {
              code: prismaError.code
            }
          },
          metadata: {
            requestId,
            timestamp: new Date().toISOString()
          }
        };
        res.status(404).json(notFoundResponse);
        return;
      
      default:
        // Generic database error
        const genericDbResponse = {
          success: false,
          error: {
            code: 'DATABASE_ERROR',
            message: 'Database operation failed',
            requestId,
            statusCode: 500,
            details: {
              code: prismaError.code
            }
          },
          metadata: {
            requestId,
            timestamp: new Date().toISOString()
          }
        };
        res.status(500).json(genericDbResponse);
        return;
    }
  }

  // Handle generic errors
  const isDevelopment = process.env.NODE_ENV === 'development';
  
  const response = {
    success: false,
    error: {
      code: 'INTERNAL_ERROR',
      message: isDevelopment ? error.message : 'An unexpected error occurred',
      requestId,
      statusCode: 500,
      ...(isDevelopment && { 
        details: { 
          stack: error.stack,
          name: error.name 
        } 
      })
    },
    metadata: {
      requestId,
      timestamp: new Date().toISOString()
    }
  };

  res.status(500).json(response);
};

/**
 * Async error wrapper
 */
export const asyncHandler = (
  fn: (req: Request, res: Response, next: NextFunction) => Promise<any>
) => {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
};