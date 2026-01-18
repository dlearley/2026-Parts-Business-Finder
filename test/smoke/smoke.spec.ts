import request from 'supertest';

import type { Env } from '../../src/config/env';
import { createApp } from '../../src/app';

describe('smoke test suite', () => {
  const env: Env = {
    NODE_ENV: 'test',
    PORT: 0,
    LOG_LEVEL: 'info',
    APP_VERSION: 'smoke',
  };

  const app = createApp(env);

  const cases = Array.from({ length: 50 }, (_, idx) => idx + 1);

  test.each(cases)('health/readiness smoke check #%s', async () => {
    const [health, ready] = await Promise.all([
      request(app).get('/healthz'),
      request(app).get('/readyz'),
    ]);

    expect(health.status).toBe(200);
    expect(health.body.status).toBe('ok');

    expect(ready.status).toBe(200);
    expect(ready.body.status).toBe('ready');
  });
});
