export const schemas = {
  Business: {
    type: 'object',
    properties: {
      id: { type: 'string' },
      name: { type: 'string' },
      category: { type: 'string', enum: ['auto', 'equipment', 'tools'] },
      location: {
        type: 'object',
        properties: {
          address: { type: 'string' },
          city: { type: 'string' },
          state: { type: 'string' },
          zip: { type: 'string' },
          coordinates: {
            type: 'object',
            properties: {
              lat: { type: 'number' },
              lng: { type: 'number' }
            }
          }
        }
      },
      rating: { type: 'number' },
      reviewsCount: { type: 'integer' }
    }
  },
  SearchResults: {
    type: 'object',
    properties: {
      results: {
        type: 'array',
        items: { $ref: '#/components/schemas/Business' }
      },
      pagination: {
        type: 'object',
        properties: {
          total: { type: 'integer' },
          page: { type: 'integer' },
          limit: { type: 'integer' },
          pages: { type: 'integer' }
        }
      }
    }
  }
};
