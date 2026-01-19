export default async function searchV1Routes(fastify) {
  fastify.get('/api/v1/search', {
    schema: {
      tags: ['Search v1'],
      summary: 'Search for parts businesses',
      description: 'Search endpoint - higher rate limit due to load',
      querystring: {
        type: 'object',
        properties: {
          q: { type: 'string', minLength: 1 },
          location: { type: 'string' },
          radius: { type: 'number', minimum: 0, maximum: 100 },
          limit: { type: 'number', minimum: 1, maximum: 100, default: 10 }
        },
        required: ['q']
      },
      response: {
        200: {
          type: 'object',
          properties: {
            results: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  id: { type: 'string' },
                  name: { type: 'string' },
                  location: { type: 'string' },
                  distance: { type: 'number' }
                }
              }
            },
            total: { type: 'integer' },
            page: { type: 'integer' }
          }
        }
      }
    },
    preHandler: [fastify.requireAuth]
  }, async () => {
    return {
      results: [
        { id: '1', name: 'Sample Parts Co', location: 'New York, NY', distance: 5.2 },
        { id: '2', name: 'Auto Parts Plus', location: 'Brooklyn, NY', distance: 8.7 }
      ],
      total: 2,
      page: 1
    };
  });

  fastify.post('/api/v1/import', {
    schema: {
      tags: ['Import v1'],
      summary: 'Import parts data',
      description: 'Resource-intensive endpoint with lower rate limit',
      body: {
        type: 'object',
        required: ['data'],
        properties: {
          data: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                part_number: { type: 'string' },
                name: { type: 'string' },
                price: { type: 'number' }
              }
            }
          }
        }
      },
      response: {
        201: {
          type: 'object',
          properties: {
            imported: { type: 'integer' },
            failed: { type: 'integer' }
          }
        }
      }
    },
    preHandler: [fastify.requireAuth, fastify.requireScopes(['write:parts'])]
  }, async (req, reply) => {
    const { data } = req.body;

    return reply.code(201).send({
      imported: data.length,
      failed: 0
    });
  });

  fastify.get('/api/v1/export', {
    schema: {
      tags: ['Export v1'],
      summary: 'Export parts data',
      description: 'Export endpoint with moderate rate limit',
      querystring: {
        type: 'object',
        properties: {
          format: { type: 'string', enum: ['json', 'csv'], default: 'json' }
        }
      },
      response: {
        200: {
          type: 'object',
          properties: {
            data: { type: 'array' },
            format: { type: 'string' },
            count: { type: 'integer' }
          }
        }
      }
    },
    preHandler: [fastify.requireAuth, fastify.requireScopes(['read:parts'])]
  }, async (req) => {
    return {
      data: [{ id: '1', name: 'Sample Part' }],
      format: req.query.format || 'json',
      count: 1
    };
  });

  fastify.get('/api/v1/query', {
    schema: {
      tags: ['Query v1'],
      summary: 'Lightweight query endpoint',
      description: 'Fast query endpoint with high rate limit',
      querystring: {
        type: 'object',
        properties: {
          id: { type: 'string' }
        },
        required: ['id']
      },
      response: {
        200: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            name: { type: 'string' },
            available: { type: 'boolean' }
          }
        }
      }
    },
    preHandler: [fastify.requireAuth]
  }, async (req) => {
    return {
      id: req.query.id,
      name: 'Sample Part',
      available: true
    };
  });
}
