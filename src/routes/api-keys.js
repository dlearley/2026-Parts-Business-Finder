export default async function apiKeysRoutes(fastify) {
  fastify.post('/api-keys', {
    schema: {
      tags: ['API Keys'],
      summary: 'Create a new API key',
      description: 'Generate a new API key with specified configuration',
      body: {
        type: 'object',
        required: ['name'],
        properties: {
          name: { type: 'string', minLength: 1, maxLength: 255 },
          description: { type: 'string', maxLength: 1000 },
          tier: { type: 'string', enum: ['free', 'pro', 'enterprise'], default: 'free' },
          environment: { type: 'string', enum: ['live', 'test'], default: 'live' },
          scopes: { type: 'array', items: { type: 'string' } },
          userId: { type: 'integer' },
          expiresAt: { type: 'string', format: 'date-time' }
        }
      },
      response: {
        201: {
          type: 'object',
          properties: {
            api_key: { type: 'string' },
            key_id: { type: 'string' },
            name: { type: 'string' },
            tier: { type: 'string' },
            environment: { type: 'string' },
            scopes: { type: 'array', items: { type: 'string' } },
            rate_limit_per_minute: { type: 'integer' },
            monthly_quota: { type: 'integer' },
            created_at: { type: 'string' },
            expires_at: { type: 'string' }
          }
        }
      }
    },
    preHandler: [fastify.requireAuth]
  }, async (req, reply) => {
    const { name, description, tier, environment, scopes, userId, expiresAt } = req.body;

    const createdBy = req.auth?.subject || 'system';

    const result = await fastify.apiKeyService.createApiKey({
      name,
      description,
      tier,
      environment,
      scopes,
      userId,
      expiresAt: expiresAt ? new Date(expiresAt) : null,
      createdBy
    });

    return reply.code(201).send({
      api_key: result.rawKey,
      key_id: result.key_id,
      name: result.name,
      tier: result.tier,
      environment: result.environment,
      scopes: result.scopes,
      rate_limit_per_minute: result.rate_limit_per_minute,
      monthly_quota: result.monthly_quota,
      created_at: result.created_at,
      expires_at: result.expires_at
    });
  });

  fastify.get('/api-keys', {
    schema: {
      tags: ['API Keys'],
      summary: 'List API keys',
      description: 'Get a list of all API keys',
      querystring: {
        type: 'object',
        properties: {
          userId: { type: 'integer' },
          environment: { type: 'string', enum: ['live', 'test'] },
          tier: { type: 'string', enum: ['free', 'pro', 'enterprise'] },
          isActive: { type: 'boolean' }
        }
      },
      response: {
        200: {
          type: 'object',
          properties: {
            keys: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  id: { type: 'integer' },
                  key_id: { type: 'string' },
                  prefix: { type: 'string' },
                  name: { type: 'string' },
                  description: { type: 'string' },
                  tier: { type: 'string' },
                  environment: { type: 'string' },
                  scopes: { type: 'array', items: { type: 'string' } },
                  rate_limit_per_minute: { type: 'integer' },
                  monthly_quota: { type: 'integer' },
                  is_active: { type: 'boolean' },
                  created_at: { type: 'string' },
                  last_used_at: { type: 'string' },
                  expires_at: { type: 'string' },
                  revoked_at: { type: 'string' }
                }
              }
            }
          }
        }
      }
    },
    preHandler: [fastify.requireAuth]
  }, async (req) => {
    const keys = await fastify.apiKeyService.listApiKeys(req.query);
    return { keys };
  });

  fastify.delete('/api-keys/:keyId', {
    schema: {
      tags: ['API Keys'],
      summary: 'Revoke an API key',
      description: 'Revoke (invalidate) an existing API key',
      params: {
        type: 'object',
        required: ['keyId'],
        properties: {
          keyId: { type: 'string' }
        }
      },
      body: {
        type: 'object',
        properties: {
          reason: { type: 'string', maxLength: 500 }
        }
      },
      response: {
        200: {
          type: 'object',
          properties: {
            message: { type: 'string' },
            key_id: { type: 'string' }
          }
        }
      }
    },
    preHandler: [fastify.requireAuth]
  }, async (req, reply) => {
    const { keyId } = req.params;
    const { reason } = req.body || {};

    const revokedBy = req.auth?.subject || 'system';

    const result = await fastify.apiKeyService.revokeApiKey(keyId, revokedBy, reason || 'User requested');

    if (!result) {
      return reply.code(404).send({
        error: {
          code: 'NOT_FOUND',
          message: 'API key not found',
          status: 404,
          request_id: req.id
        }
      });
    }

    return {
      message: 'API key revoked successfully',
      key_id: result.key_id
    };
  });

  fastify.post('/api-keys/:keyId/rotate', {
    schema: {
      tags: ['API Keys'],
      summary: 'Rotate an API key',
      description: 'Generate a new API key and deprecate the old one with a grace period',
      params: {
        type: 'object',
        required: ['keyId'],
        properties: {
          keyId: { type: 'string' }
        }
      },
      response: {
        200: {
          type: 'object',
          properties: {
            new_key: { type: 'string' },
            new_key_id: { type: 'string' },
            old_key_expires_at: { type: 'string' },
            message: { type: 'string' }
          }
        }
      }
    },
    preHandler: [fastify.requireAuth]
  }, async (req, reply) => {
    const { keyId } = req.params;
    const createdBy = req.auth?.subject || 'system';

    try {
      const result = await fastify.apiKeyService.rotateApiKey(keyId, createdBy);

      return {
        new_key: result.newKey.rawKey,
        new_key_id: result.newKey.key_id,
        old_key_expires_at: result.oldKeyExpiresAt.toISOString(),
        message: `API key rotated successfully. Old key will expire at ${result.oldKeyExpiresAt.toISOString()}`
      };
    } catch (err) {
      return reply.code(404).send({
        error: {
          code: 'NOT_FOUND',
          message: err.message,
          status: 404,
          request_id: req.id
        }
      });
    }
  });

  fastify.get('/api-keys/:keyId/usage', {
    schema: {
      tags: ['API Keys'],
      summary: 'Get API key usage statistics',
      description: 'Retrieve usage statistics for a specific API key',
      params: {
        type: 'object',
        required: ['keyId'],
        properties: {
          keyId: { type: 'string' }
        }
      },
      querystring: {
        type: 'object',
        properties: {
          periodStart: { type: 'string', format: 'date-time' },
          periodEnd: { type: 'string', format: 'date-time' }
        }
      },
      response: {
        200: {
          type: 'object',
          properties: {
            key_id: { type: 'string' },
            request_count: { type: 'integer' },
            avg_response_time: { type: 'number' },
            p95_response_time: { type: 'number' },
            error_count: { type: 'integer' },
            period_start: { type: 'string' },
            period_end: { type: 'string' }
          }
        }
      }
    },
    preHandler: [fastify.requireAuth]
  }, async (req, reply) => {
    const { keyId } = req.params;
    const now = new Date();
    const periodStart = req.query.periodStart
      ? new Date(req.query.periodStart)
      : new Date(now.getFullYear(), now.getMonth(), 1);
    const periodEnd = req.query.periodEnd
      ? new Date(req.query.periodEnd)
      : now;

    const keyResult = await fastify.db.query(
      'SELECT id FROM api_keys WHERE key_id = $1',
      [keyId]
    );

    if (keyResult.rows.length === 0) {
      return reply.code(404).send({
        error: {
          code: 'NOT_FOUND',
          message: 'API key not found',
          status: 404,
          request_id: req.id
        }
      });
    }

    const apiKeyId = keyResult.rows[0].id;
    const stats = await fastify.apiKeyService.getKeyUsageStats(apiKeyId, periodStart, periodEnd);

    return {
      key_id: keyId,
      request_count: parseInt(stats.request_count || '0', 10),
      avg_response_time: parseFloat(stats.avg_response_time || '0'),
      p95_response_time: parseFloat(stats.p95_response_time || '0'),
      error_count: parseInt(stats.error_count || '0', 10),
      period_start: periodStart.toISOString(),
      period_end: periodEnd.toISOString()
    };
  });
}
