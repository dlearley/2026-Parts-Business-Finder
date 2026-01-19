import fp from 'fastify-plugin';
import { ApiKeyService } from '../services/api-key.service.js';
import { JwtService } from '../services/jwt.service.js';

function getClientIp(req) {
  const xf = req.headers['x-forwarded-for'];
  if (typeof xf === 'string' && xf.length > 0) {
    return xf.split(',')[0].trim();
  }
  return req.ip;
}

async function authPlugin(fastify) {
  const apiKeyService = new ApiKeyService(fastify.db, fastify.log);
  const jwtService = new JwtService(fastify.db, fastify.log);

  fastify.decorate('apiKeyService', apiKeyService);
  fastify.decorate('jwtService', jwtService);

  fastify.decorateRequest('auth', null);

  fastify.addHook('onRequest', async (req) => {
    const apiKey = req.headers['x-api-key'];
    const authorization = req.headers.authorization;

    req.auth = {
      type: 'anonymous',
      scopes: [],
      tier: null,
      subject: null,
      apiKey: null,
      user: null
    };

    const ip = getClientIp(req);

    if (typeof apiKey === 'string' && apiKey.length > 0) {
      const validated = await apiKeyService.validateApiKey(apiKey);
      if (validated) {
        req.auth = {
          type: 'apiKey',
          scopes: validated.scopes,
          tier: validated.tier,
          subject: validated.keyId,
          apiKey: validated,
          user: null,
          ip
        };
      }
      return;
    }

    if (typeof authorization === 'string' && authorization.startsWith('Bearer ')) {
      const token = authorization.slice('Bearer '.length).trim();

      // Support using API keys via Bearer as well
      if (token.startsWith('pbf_')) {
        const validated = await apiKeyService.validateApiKey(token);
        if (validated) {
          req.auth = {
            type: 'apiKey',
            scopes: validated.scopes,
            tier: validated.tier,
            subject: validated.keyId,
            apiKey: validated,
            user: null,
            ip
          };
        }
        return;
      }

      const verified = await jwtService.verifyToken(token);
      if (verified) {
        req.auth = {
          type: 'jwt',
          scopes: verified.scopes || [],
          tier: null,
          subject: verified.userId,
          apiKey: null,
          user: verified,
          ip
        };
      }
    }
  });

  fastify.decorate('requireAuth', async (req, reply) => {
    if (!req.auth || req.auth.type === 'anonymous') {
      return reply.code(401).send({
        error: {
          code: 'UNAUTHORIZED',
          message: 'Authentication required',
          status: 401,
          request_id: req.id
        }
      });
    }
  });

  fastify.decorate('requireScopes', (requiredScopes = []) => {
    return async (req, reply) => {
      if (!req.auth || req.auth.type === 'anonymous') {
        return reply.code(401).send({
          error: {
            code: 'UNAUTHORIZED',
            message: 'Authentication required',
            status: 401,
            request_id: req.id
          }
        });
      }

      const scopes = new Set(req.auth.scopes || []);
      const missing = requiredScopes.filter((s) => !scopes.has(s));
      if (missing.length > 0) {
        return reply.code(403).send({
          error: {
            code: 'FORBIDDEN',
            message: `Missing required scopes: ${missing.join(', ')}`,
            status: 403,
            request_id: req.id,
            details: { missing_scopes: missing }
          }
        });
      }
    };
  });
}

export default fp(authPlugin);
