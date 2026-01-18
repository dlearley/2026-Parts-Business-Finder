import { Router } from 'express';
import { z } from 'zod';

import type { Env } from '../config/env';

const echoBodySchema = z.object({
  message: z.string().min(1),
});

export function createApiRouter(env: Env): Router {
  const router = Router();

  router.get('/version', (_req, res) => {
    res.status(200).json({ version: env.APP_VERSION });
  });

  router.post('/echo', (req, res) => {
    const parsed = echoBodySchema.safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid request body' });
    }

    return res.status(200).json({ message: parsed.data.message });
  });

  return router;
}
