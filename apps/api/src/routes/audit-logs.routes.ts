import { Router } from 'express';
import { auditLogController } from '../controllers/audit-log.controller';
import { authMiddleware } from '../middleware/auth.middleware';
import { permissionMiddleware } from '../middleware/permission.middleware';
import { Permission } from '../types/auth.types';
import { rateLimitMiddleware } from '../middleware/rate-limit.middleware';

const router = Router();
const apiRateLimit = rateLimitMiddleware.createApiRateLimiter();

// All routes require authentication
router.use(authMiddleware.requireAuth);

// Get audit logs with filters
router.get(
  '/',
  apiRateLimit,
  permissionMiddleware.requirePermission(Permission.VIEW_AUDIT_LOGS),
  auditLogController.getAuditLogs
);

// Get audit log by ID
router.get(
  '/:id',
  apiRateLimit,
  permissionMiddleware.requirePermission(Permission.VIEW_AUDIT_LOGS),
  auditLogController.getAuditLogById
);

// Get security summary
router.get(
  '/summary/security',
  apiRateLimit,
  permissionMiddleware.requirePermission(Permission.VIEW_AUDIT_LOGS),
  auditLogController.getSecuritySummary
);

export default router;
