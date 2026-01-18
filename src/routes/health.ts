import { Router } from 'express';

import type { Env } from '../config/env';

export function createHealthRouter(env: Env): Router {
  const router = Router();

  router.get('/healthz', (_req, res) => {
    res.status(200).json({
      status: 'ok',
      uptimeSeconds: Math.floor(process.uptime()),
      version: env.APP_VERSION,
      nodeEnv: env.NODE_ENV,
    });
  });

  router.get('/readyz', (_req, res) => {
    res.status(200).json({ status: 'ready' });
  });

  return router;
}
