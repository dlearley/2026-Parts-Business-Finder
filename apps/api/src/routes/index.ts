import { Router } from 'express';
import { rateLimitMiddleware } from '../middleware/rate-limit.middleware';
import { securityHeadersMiddleware } from '../middleware/security-headers.middleware';
import { apiKeyAuthMiddleware } from '../middleware/api-key-auth.middleware';
import { errorHandler } from '../middleware/error.middleware';

// Import route modules
import authRoutes from './auth.routes';
import apiKeyRoutes from './api-keys.routes';
import auditLogRoutes from './audit-logs.routes';

const router = Router();

// Apply security headers to all routes
router.use(securityHeadersMiddleware.applySecurityHeaders());
router.use(securityHeadersMiddleware.applyCors());

// Apply global rate limiting
router.use(rateLimitMiddleware.createApiRateLimiter());

// Apply API key authentication (optional - falls back to JWT)
router.use(apiKeyAuthMiddleware.optionalApiKey);

// Mount route modules
router.use('/auth', authRoutes);
router.use('/api-keys', apiKeyRoutes);
router.use('/audit-logs', auditLogRoutes);

// Health check endpoint (public)
router.get('/health', (req, res) => {
  res.status(200).json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    version: process.env.npm_package_version || '1.0.0',
  });
});

// Apply error handler last
router.use(errorHandler);

export default router;
