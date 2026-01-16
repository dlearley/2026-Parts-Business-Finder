import { Request, Response, NextFunction } from 'express';

/**
 * 404 Not Found middleware
 */
export const notFoundMiddleware = (
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  const response = {
    success: false,
    error: {
      code: 'NOT_FOUND',
      message: `Route ${req.method} ${req.path} not found`,
      requestId: req.id,
      statusCode: 404,
      details: {
        method: req.method,
        path: req.path,
        query: req.query,
        availableEndpoints: [
          'GET /health',
          'GET /health/live',
          'GET /health/ready',
          'GET /api/v1/users',
          'POST /api/v1/users',
          'GET /api/v1/users/:id',
          'PATCH /api/v1/users/:id',
          'DELETE /api/v1/users/:id',
          'GET /api/v1/organizations',
          'POST /api/v1/organizations',
          'GET /api/v1/organizations/:id',
          'PATCH /api/v1/organizations/:id',
          'DELETE /api/v1/organizations/:id',
          'GET /api/v1/parts',
          'POST /api/v1/parts',
          'GET /api/v1/parts/:id',
          'PATCH /api/v1/parts/:id',
          'DELETE /api/v1/parts/:id',
          'GET /api/v1/businesses',
          'POST /api/v1/businesses',
          'GET /api/v1/businesses/:id',
          'PATCH /api/v1/businesses/:id',
          'DELETE /api/v1/businesses/:id',
        ]
      }
    },
    metadata: {
      requestId: req.id,
      timestamp: new Date().toISOString(),
      method: req.method,
      path: req.path
    }
  };

  res.status(404).json(response);
};