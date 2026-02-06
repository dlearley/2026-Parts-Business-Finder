import { Request, Response, NextFunction } from 'express';
import { httpRequestCounter, httpRequestDurationMicroseconds, httpRequestsInProgress } from '../services/metrics.service';

export const metricsMiddleware = (req: Request, res: Response, next: NextFunction) => {
  const start = process.hrtime();
  
  httpRequestsInProgress.inc();

  res.on('finish', () => {
    const duration = process.hrtime(start);
    const durationInSeconds = duration[0] + duration[1] / 1e9;
    
    const route = req.route ? req.route.path : req.path;
    const labels = {
      method: req.method,
      route: route,
      status_code: res.statusCode.toString(),
    };

    httpRequestCounter.inc(labels);
    httpRequestDurationMicroseconds.observe(labels, durationInSeconds);
    httpRequestsInProgress.dec();
  });

  next();
};
