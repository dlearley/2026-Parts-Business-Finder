import { Router } from 'express';
import { getLiveness, getReadiness, getDetailedHealth } from '@/observability/health/health-checker';
import { asyncHandler } from '@/middleware';

const router = Router();

// Liveness probe
router.get('/live', asyncHandler(getLiveness));

// Readiness probe
router.get('/ready', asyncHandler(getReadiness));

// Detailed health check
router.get('/detailed', asyncHandler(getDetailedHealth));

// Basic health status
router.get('/', asyncHandler(getLiveness));

export default router;