import { Request, Response, NextFunction } from 'express';
import { logger, redactSensitiveData } from '../services/logger.service';

export const loggingMiddleware = (req: Request, res: Response, next: NextFunction) => {
  const { method, url, body, query, headers } = req;
  const requestId = headers['x-request-id'] || Math.random().toString(36).substring(7);

  logger.info(`Incoming ${method} ${url}`, {
    requestId,
    method,
    url,
    query: redactSensitiveData(query),
    body: redactSensitiveData(body),
    userAgent: headers['user-agent'],
  });

  res.on('finish', () => {
    logger.info(`Outgoing ${method} ${url} - ${res.statusCode}`, {
      requestId,
      method,
      url,
      statusCode: res.statusCode,
    });
  });

  next();
};
