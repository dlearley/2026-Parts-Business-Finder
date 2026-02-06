import { Request, Response, NextFunction } from 'express';
import { ErrorTracker } from '../services/error-tracker.service';

export const errorTrackingMiddleware = (err: any, req: Request, res: Response, next: NextFunction) => {
  ErrorTracker.trackError(err, {
    url: req.url,
    method: req.method,
    body: req.body,
    params: req.params,
    query: req.query,
    headers: req.headers,
  });

  res.status(err.status || 500).json({
    error: {
      message: err.message || 'Internal Server Error',
      status: err.status || 500,
    },
  });
};
