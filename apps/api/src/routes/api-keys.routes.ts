import { Router } from 'express';
import { apiKeyController } from '../controllers/api-key.controller';
import { authMiddleware } from '../middleware/auth.middleware';
import { permissionMiddleware } from '../middleware/permission.middleware';
import { Permission } from '../types/auth.types';
import { rateLimitMiddleware } from '../middleware/rate-limit.middleware';

const router = Router();
const apiRateLimit = rateLimitMiddleware.createApiRateLimiter();

// All routes require authentication
router.use(authMiddleware.requireAuth);

// Create API key (requires create_api_key permission)
router.post(
  '/',
  apiRateLimit,
  permissionMiddleware.requirePermission(Permission.CREATE_API_KEY),
  apiKeyController.createApiKey
);

// List API keys (requires list_api_keys permission)
router.get(
  '/',
  apiRateLimit,
  permissionMiddleware.requirePermission(Permission.LIST_API_KEYS),
  apiKeyController.listApiKeys
);

// Get API key usage (requires view_audit_logs permission)
router.get(
  '/:id/usage',
  apiRateLimit,
  permissionMiddleware.requirePermission(Permission.VIEW_AUDIT_LOGS),
  apiKeyController.getApiKeyUsage
);

// Revoke API key (requires revoke_api_key permission)
router.delete(
  '/:id',
  apiRateLimit,
  permissionMiddleware.requirePermission(Permission.REVOKE_API_KEY),
  apiKeyController.revokeApiKey
);

export default router;
