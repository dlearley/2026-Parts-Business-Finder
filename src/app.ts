import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import pino from 'pino';
import pinoHttp from 'pino-http';

import type { Env } from './config/env';
import { getEnv } from './config/env';
import { createApiRouter } from './routes/api';
import { createHealthRouter } from './routes/health';

export function createApp(env: Env = getEnv()): express.Express {
  const logger = pino({ level: env.LOG_LEVEL });

  const app = express();
  app.disable('x-powered-by');

  app.use(helmet());
  app.use(cors());
  app.use(express.json({ limit: '1mb' }));

  app.use(
    pinoHttp({
      logger,
      customAttributeKeys: {
        req: 'request',
        res: 'response',
        err: 'error',
      },
    }),
  );

  app.use(createHealthRouter(env));
  app.use('/api', createApiRouter(env));

  app.use((_req, res) => {
    res.status(404).json({ error: 'Not Found' });
  });

  app.use((err: unknown, req: express.Request, res: express.Response, next: express.NextFunction) => {
    void next;

    req.log.error({ err }, 'Unhandled error');
    res.status(500).json({ error: 'Internal Server Error' });
  });

  return app;
}
