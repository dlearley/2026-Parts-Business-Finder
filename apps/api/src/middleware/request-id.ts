import { Request, Response, NextFunction } from 'express';
import { v4 as uuidv4 } from 'uuid';

export interface RequestWithId extends Request {
  id?: string;
}

/**
 * Request ID middleware for tracing
 */
export function requestIdMiddleware(req: RequestWithId, res: Response, next: NextFunction): void {
  // Extract existing request ID or generate new one
  const requestId = req.get('X-Request-ID') || uuidv4();
  
  // Attach to request object
  req.id = requestId;
  
  // Add to response headers
  res.setHeader('X-Request-ID', requestId);
  
  // Continue to next middleware
  next();
}