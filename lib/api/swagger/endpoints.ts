// Example: Search endpoint documentation
export const searchEndpoint = {
  get: {
    tags: ['Search'],
    summary: 'Search for parts businesses',
    description: 'Search for parts businesses by keywords, category, or location',
    operationId: 'searchBusinesses',
    parameters: [
      {
        name: 'q',
        in: 'query',
        description: 'Search query',
        required: true,
        schema: { type: 'string' }
      },
      {
        name: 'category',
        in: 'query',
        description: 'Filter by category',
        schema: { type: 'string', enum: ['auto', 'equipment', 'tools'] }
      },
      {
        name: 'location',
        in: 'query',
        description: 'Filter by location (lat,lng,radius)',
        schema: { type: 'string', example: '40.7128,-74.0060,50km' }
      },
      {
        name: 'page',
        in: 'query',
        description: 'Page number',
        schema: { type: 'integer', default: 1 }
      },
      {
        name: 'limit',
        in: 'query',
        description: 'Results per page',
        schema: { type: 'integer', default: 20, maximum: 100 }
      }
    ],
    responses: {
      200: {
        description: 'Search results',
        content: {
          'application/json': {
            schema: { $ref: '#/components/schemas/SearchResults' }
          }
        }
      },
      400: { description: 'Invalid query parameters' },
      401: { description: 'Unauthorized' },
      429: { description: 'Rate limit exceeded' }
    }
  }
};
