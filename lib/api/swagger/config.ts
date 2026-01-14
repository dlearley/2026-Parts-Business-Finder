export const swaggerDefinition = {
  openapi: '3.0.0',
  info: {
    title: '2026 Parts Business Finder API',
    version: '1.0.0',
    description: 'API for parts business search and management',
    contact: {
      email: 'api-support@partsfinder.com',
      url: 'https://partsfinder.com/support'
    },
    license: {
      name: 'Apache 2.0',
      url: 'https://www.apache.org/licenses/LICENSE-2.0.html'
    }
  },
  servers: [
    {
      url: 'https://api.partsfinder.com/v1',
      description: 'Production API'
    },
    {
      url: 'https://staging-api.partsfinder.com/v1',
      description: 'Staging API'
    },
    {
      url: 'http://localhost:3000/api/v1',
      description: 'Local development'
    }
  ],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT'
      },
      apiKeyAuth: {
        type: 'apiKey',
        in: 'header',
        name: 'X-API-Key'
      }
    },
    schemas: {
      // All models defined here
    }
  }
};
