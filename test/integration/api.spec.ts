import request from 'supertest';

import type { Env } from '../../src/config/env';
import { createApp } from '../../src/app';

describe('API endpoints', () => {
  const env: Env = {
    NODE_ENV: 'test',
    PORT: 0,
    LOG_LEVEL: 'info',
    APP_VERSION: 'test',
  };

  it('GET /api/version returns version', async () => {
    const app = createApp(env);

    const res = await request(app).get('/api/version');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ version: 'test' });
  });

  it('POST /api/echo echoes message', async () => {
    const app = createApp(env);

    const res = await request(app).post('/api/echo').send({ message: 'hello' });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ message: 'hello' });
  });

  it('POST /api/echo rejects invalid body', async () => {
    const app = createApp(env);

    const res = await request(app).post('/api/echo').send({ message: '' });

    expect(res.status).toBe(400);
  });
});
