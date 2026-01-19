import { test, describe, beforeAll, afterAll } from '@jest/globals';
import { build } from '../src/server.js';

describe('API Keys', () => {
  let app;

  beforeAll(async () => {
    app = await build({ logger: false, inMemory: true });
    await app.ready();
  });

  afterAll(async () => {
    await app.close();
  });

  test('should create an API key', async () => {
    const testApiKey = await app.apiKeyService.createApiKey({
      name: 'Test Admin Key',
      tier: 'free',
      environment: 'test',
      scopes: ['read:parts'],
      createdBy: 'test'
    });

    const response = await app.inject({
      method: 'POST',
      url: '/api-keys',
      headers: {
        'x-api-key': testApiKey.rawKey
      },
      payload: {
        name: 'Test Key',
        tier: 'free',
        environment: 'test',
        scopes: ['read:parts']
      }
    });

    expect(response.statusCode).toBe(201);
    const body = JSON.parse(response.body);
    expect(body.api_key).toBeDefined();
    expect(body.api_key).toMatch(/^pbf_test_/);
    expect(body.name).toBe('Test Key');
    expect(body.tier).toBe('free');
  });

  test('should validate a valid API key', async () => {
    const result = await app.apiKeyService.createApiKey({
      name: 'Validation Test',
      tier: 'pro',
      environment: 'test',
      scopes: ['read:parts'],
      createdBy: 'test'
    });

    const validated = await app.apiKeyService.validateApiKey(result.rawKey);

    expect(validated).not.toBeNull();
    expect(validated.name).toBe('Validation Test');
    expect(validated.tier).toBe('pro');
    expect(validated.scopes).toContain('read:parts');
  });

  test('should not validate an invalid API key', async () => {
    const validated = await app.apiKeyService.validateApiKey('pbf_test_invalid123');

    expect(validated).toBeNull();
  });

  test('should list API keys', async () => {
    const testApiKey = await app.apiKeyService.createApiKey({
      name: 'List Test Admin',
      tier: 'free',
      environment: 'test',
      createdBy: 'test'
    });

    const response = await app.inject({
      method: 'GET',
      url: '/api-keys',
      headers: {
        'x-api-key': testApiKey.rawKey
      }
    });

    expect(response.statusCode).toBe(200);
    const body = JSON.parse(response.body);
    expect(body.keys).toBeDefined();
    expect(Array.isArray(body.keys)).toBe(true);
  });

  test('should revoke an API key', async () => {
    const result = await app.apiKeyService.createApiKey({
      name: 'Revoke Test Key',
      tier: 'free',
      environment: 'test',
      createdBy: 'test'
    });

    const adminKey = await app.apiKeyService.createApiKey({
      name: 'Admin Key',
      tier: 'free',
      environment: 'test',
      createdBy: 'test'
    });

    const response = await app.inject({
      method: 'DELETE',
      url: `/api-keys/${result.key_id}`,
      headers: {
        'x-api-key': adminKey.rawKey
      },
      payload: {
        reason: 'Test revocation'
      }
    });

    expect(response.statusCode).toBe(200);

    const validated = await app.apiKeyService.validateApiKey(result.rawKey);
    expect(validated).toBeNull();
  });

  test('should rotate an API key', async () => {
    const result = await app.apiKeyService.createApiKey({
      name: 'Rotate Test Key',
      tier: 'pro',
      environment: 'test',
      createdBy: 'test'
    });

    const adminKey = await app.apiKeyService.createApiKey({
      name: 'Admin Key',
      tier: 'free',
      environment: 'test',
      createdBy: 'test'
    });

    const response = await app.inject({
      method: 'POST',
      url: `/api-keys/${result.key_id}/rotate`,
      headers: {
        'x-api-key': adminKey.rawKey
      }
    });

    expect(response.statusCode).toBe(200);
    const body = JSON.parse(response.body);
    expect(body.new_key).toBeDefined();
    expect(body.new_key).toMatch(/^pbf_test_/);
    expect(body.old_key_expires_at).toBeDefined();

    const newValidated = await app.apiKeyService.validateApiKey(body.new_key);
    expect(newValidated).not.toBeNull();
  });
});
