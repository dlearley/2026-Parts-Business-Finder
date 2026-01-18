import request from 'supertest';

import type { Env } from '../../src/config/env';
import { createApp } from '../../src/app';

describe('health endpoints', () => {
  const env: Env = {
    NODE_ENV: 'test',
    PORT: 0,
    LOG_LEVEL: 'info',
    APP_VERSION: 'test',
  };

  it('GET /healthz returns ok', async () => {
    const app = createApp(env);

    const res = await request(app).get('/healthz');

    expect(res.status).toBe(200);
    expect(res.body).toEqual(
      expect.objectContaining({
        status: 'ok',
        version: 'test',
        nodeEnv: 'test',
      }),
    );
  });

  it('GET /readyz returns ready', async () => {
    const app = createApp(env);

    const res = await request(app).get('/readyz');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ready' });
  });
});
