import { test, describe, beforeAll, afterAll } from '@jest/globals';
import { build } from '../src/server.js';

describe('Authentication', () => {
  let app;
  let validApiKey;

  beforeAll(async () => {
    app = await build({ logger: false, inMemory: true });
    await app.ready();

    validApiKey = await app.apiKeyService.createApiKey({
      name: 'Auth Test Key',
      tier: 'free',
      environment: 'test',
      scopes: ['read:parts'],
      createdBy: 'test'
    });
  });

  afterAll(async () => {
    await app.close();
  });

  test('should accept valid API key in X-API-Key header', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/api/v1/query?id=test',
      headers: {
        'x-api-key': validApiKey.rawKey
      }
    });

    expect(response.statusCode).toBe(200);
  });

  test('should accept valid API key in Authorization header', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/api/v1/query?id=test',
      headers: {
        'authorization': `Bearer ${validApiKey.rawKey}`
      }
    });

    expect(response.statusCode).toBe(200);
  });

  test('should reject invalid API key', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/api/v1/query?id=test',
      headers: {
        'x-api-key': 'pbf_test_invalid_key_12345'
      }
    });

    expect(response.statusCode).toBe(401);
    const body = JSON.parse(response.body);
    expect(body.error.code).toBe('UNAUTHORIZED');
  });

  test('should reject request without authentication', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/api/v1/query?id=test'
    });

    expect(response.statusCode).toBe(401);
  });

  test('should enforce scope requirements', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/v1/import',
      headers: {
        'x-api-key': validApiKey.rawKey,
        'content-type': 'application/json'
      },
      payload: {
        data: [{ part_number: '123', name: 'Test', price: 10 }]
      }
    });

    expect(response.statusCode).toBe(403);
    const body = JSON.parse(response.body);
    expect(body.error.code).toBe('FORBIDDEN');
    expect(body.error.details.missing_scopes).toContain('write:parts');
  });

  test('should allow request with correct scopes', async () => {
    const keyWithWriteScope = await app.apiKeyService.createApiKey({
      name: 'Write Test Key',
      tier: 'free',
      environment: 'test',
      scopes: ['read:parts', 'write:parts'],
      createdBy: 'test'
    });

    const response = await app.inject({
      method: 'POST',
      url: '/api/v1/import',
      headers: {
        'x-api-key': keyWithWriteScope.rawKey,
        'content-type': 'application/json'
      },
      payload: {
        data: [{ part_number: '123', name: 'Test', price: 10 }]
      }
    });

    expect(response.statusCode).toBe(201);
  });

  test('should reject expired API key', async () => {
    const expiredKey = await app.apiKeyService.createApiKey({
      name: 'Expired Key',
      tier: 'free',
      environment: 'test',
      scopes: ['read:parts'],
      expiresAt: new Date(Date.now() - 1000),
      createdBy: 'test'
    });

    const response = await app.inject({
      method: 'GET',
      url: '/api/v1/query?id=test',
      headers: {
        'x-api-key': expiredKey.rawKey
      }
    });

    expect(response.statusCode).toBe(401);
  });
});
