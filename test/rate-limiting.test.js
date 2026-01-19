import { test, describe, beforeAll, afterAll } from '@jest/globals';
import { build } from '../src/server.js';

describe('Rate Limiting', () => {
  let app;
  let apiKey;

  beforeAll(async () => {
    app = await build({ logger: false, inMemory: true });
    await app.ready();

    apiKey = await app.apiKeyService.createApiKey({
      name: 'Rate Limit Test',
      tier: 'free',
      environment: 'test',
      scopes: ['read:parts'],
      createdBy: 'test'
    });
  });

  afterAll(async () => {
    await app.close();
  });

  test('should include rate limit headers', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/api/v1/query?id=test',
      headers: {
        'x-api-key': apiKey.rawKey
      }
    });

    expect(response.statusCode).toBe(200);
    expect(response.headers['x-ratelimit-limit']).toBeDefined();
    expect(response.headers['x-ratelimit-remaining']).toBeDefined();
    expect(response.headers['x-ratelimit-reset']).toBeDefined();
  });

  test('should include quota headers', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/api/v1/query?id=test',
      headers: {
        'x-api-key': apiKey.rawKey
      }
    });

    expect(response.statusCode).toBe(200);
    expect(response.headers['x-quota-limit']).toBeDefined();
    expect(response.headers['x-quota-used']).toBeDefined();
    expect(response.headers['x-quota-remaining']).toBeDefined();
    expect(response.headers['x-quota-reset']).toBeDefined();
  });

  test('should enforce rate limits', async () => {
    const testKey = await app.apiKeyService.createApiKey({
      name: 'Low Limit Test',
      tier: 'free',
      environment: 'test',
      scopes: ['read:parts'],
      createdBy: 'test'
    });

    await app.db.query(
      'UPDATE api_keys SET rate_limit_per_minute = 2 WHERE key_id = $1',
      [testKey.key_id]
    );

    const responses = [];
    for (let i = 0; i < 5; i++) {
      const response = await app.inject({
        method: 'GET',
        url: '/api/v1/query?id=test',
        headers: {
          'x-api-key': testKey.rawKey
        }
      });
      responses.push(response.statusCode);
    }

    const successCount = responses.filter((s) => s === 200).length;
    const rateLimitCount = responses.filter((s) => s === 429).length;

    expect(successCount).toBeLessThanOrEqual(3);
    expect(rateLimitCount).toBeGreaterThanOrEqual(1);
  });
});
