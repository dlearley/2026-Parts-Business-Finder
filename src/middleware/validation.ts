import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';

/**
 * Request validation middleware
 */
export const validateBody = (schema: z.ZodSchema) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    try {
      const validatedData = schema.parse(req.body);
      req.body = validatedData;
      next();
    } catch (error) {
      if (error instanceof z.ZodError) {
        const validationErrors = error.errors.map(err => ({
          field: err.path.join('.'),
          message: err.message,
          received: err.received,
          code: err.code
        }));
        
        next(new Error(`Validation failed: ${validationErrors.map(e => e.message).join(', ')}`));
        return;
      }
      next(error);
    }
  };
};

/**
 * Middleware to validate query parameters using Zod schemas
 */
export const validateQuery = (schema: z.ZodSchema) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    try {
      const validatedData = schema.parse(req.query);
      req.query = validatedData;
      next();
    } catch (error) {
      if (error instanceof z.ZodError) {
        const validationErrors = error.errors.map(err => ({
          field: err.path.join('.'),
          message: err.message,
          received: err.received,
          code: err.code
        }));
        
        next(new Error(`Query validation failed: ${validationErrors.map(e => e.message).join(', ')}`));
        return;
      }
      next(error);
    }
  };
};

/**
 * Middleware to validate URL parameters using Zod schemas
 */
export const validateParams = (schema: z.ZodSchema) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    try {
      const validatedData = schema.parse(req.params);
      req.params = validatedData;
      next();
    } catch (error) {
      if (error instanceof z.ZodError) {
        const validationErrors = error.errors.map(err => ({
          field: err.path.join('.'),
          message: err.message,
          received: err.received,
          code: err.code
        }));
        
        next(new Error(`Parameter validation failed: ${validationErrors.map(e => e.message).join(', ')}`));
        return;
      }
      next(error);
    }
  };
};

/**
 * Generic validation middleware that can handle body, query, params
 */
export const validate = (
  schema: {
    body?: z.ZodSchema;
    query?: z.ZodSchema;
    params?: z.ZodSchema;
  }
) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    try {
      // Validate body if schema provided
      if (schema.body) {
        req.body = schema.body.parse(req.body);
      }
      
      // Validate query if schema provided
      if (schema.query) {
        req.query = schema.query.parse(req.query);
      }
      
      // Validate params if schema provided
      if (schema.params) {
        req.params = schema.params.parse(req.params);
      }
      
      next();
    } catch (error) {
      if (error instanceof z.ZodError) {
        const validationErrors = error.errors.map(err => ({
          field: err.path.join('.'),
          message: err.message,
          received: err.received,
          code: err.code
        }));
        
        next(new Error(`Validation failed: ${validationErrors.map(e => e.message).join(', ')}`));
        return;
      }
      next(error);
    }
  };
};

/**
 * Validation middleware placeholder
 */
export const validationMiddleware = (
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  next();
};