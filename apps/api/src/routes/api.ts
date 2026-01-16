import { Router } from 'express';

const router = Router();

/**
 * @swagger
 * /api:
 *   get:
 *     summary: API information
 *     description: Returns API version and available endpoints
 *     tags: [API]
 *     responses:
 *       200:
 *         description: API information
 */
router.get('/', (req, res) => {
  res.json({
    name: '2026 Parts Business Finder API',
    version: '1.0.0',
    description: 'Production-grade Parts Business Finder API with comprehensive testing infrastructure',
    environment: process.env.NODE_ENV || 'development',
    endpoints: {
      health: '/health',
      auth: '/api/auth',
      users: '/api/users',
      organizations: '/api/organizations',
      parts: '/api/parts',
      business: '/api/business',
    },
    documentation: '/docs',
    timestamp: new Date().toISOString(),
  });
});

export { router as apiRoutes };