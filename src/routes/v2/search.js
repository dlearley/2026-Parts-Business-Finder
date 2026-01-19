export default async function searchV2Routes(fastify) {
  fastify.get('/api/v2/search', {
    schema: {
      tags: ['Search v2'],
      summary: 'Search for parts businesses (v2)',
      description: 'v2 adds metadata and pagination details',
      querystring: {
        type: 'object',
        properties: {
          q: { type: 'string', minLength: 1 },
          location: { type: 'string' },
          radius: { type: 'number', minimum: 0, maximum: 100 },
          limit: { type: 'number', minimum: 1, maximum: 100, default: 10 },
          cursor: { type: 'string' }
        },
        required: ['q']
      },
      response: {
        200: {
          type: 'object',
          properties: {
            data: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  id: { type: 'string' },
                  name: { type: 'string' },
                  location: { type: 'string' },
                  distance: { type: 'number' },
                  score: { type: 'number' }
                }
              }
            },
            meta: {
              type: 'object',
              properties: {
                total: { type: 'integer' },
                next_cursor: { type: 'string' }
              }
            }
          }
        }
      }
    },
    preHandler: [fastify.requireAuth]
  }, async (_req) => {
    return {
      data: [
        { id: '1', name: 'Sample Parts Co', location: 'New York, NY', distance: 5.2, score: 0.98 },
        { id: '2', name: 'Auto Parts Plus', location: 'Brooklyn, NY', distance: 8.7, score: 0.91 }
      ],
      meta: {
        total: 2,
        next_cursor: null
      }
    };
  });
}
