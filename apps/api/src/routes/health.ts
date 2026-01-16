import { Router, Request, Response } from 'express';
import { checkDatabaseHealth } from '@pbf/database';
import { ApiResponse } from '@pbf/types';

const router = Router();

/**
 * GET /health
 * Basic health check endpoint
 */
router.get('/', async (req: Request, res: Response) => {
  try {
    const response: ApiResponse = {
      success: true,
      data: {
        status: 'healthy',
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
        memory: process.memoryUsage(),
        version: process.env.npm_package_version || '1.0.0',
      },
    };
    res.json(response);
  } catch (error) {
    const errorResponse: ApiResponse = {
      success: false,
      error: {
        code: 'HEALTH_CHECK_FAILED',
        message: 'Health check failed',
      },
    };
    res.status(500).json(errorResponse);
  }
});

/**
 * GET /health/detailed
 * Detailed health check with database connectivity
 */
router.get('/detailed', async (req: Request, res: Response) => {
  const healthChecks = {
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    memory: process.memoryUsage(),
    version: process.env.npm_package_version || '1.0.0',
    checks: {
      database: {
        status: 'unknown',
        responseTime: null,
        error: null,
      },
    },
  };

  // Check database connectivity
  const dbStart = Date.now();
  try {
    const isHealthy = await checkDatabaseHealth();
    const responseTime = Date.now() - dbStart;
    
    healthChecks.checks.database = {
      status: isHealthy ? 'healthy' : 'unhealthy',
      responseTime,
      error: null,
    };
  } catch (error) {
    const responseTime = Date.now() - dbStart;
    healthChecks.checks.database = {
      status: 'unhealthy',
      responseTime,
      error: error instanceof Error ? error.message : 'Unknown database error',
    };
  }

  // Determine overall health
  const isHealthy = healthChecks.checks.database.status === 'healthy';
  const statusCode = isHealthy ? 200 : 503;

  const response: ApiResponse = {
    success: isHealthy,
    data: healthChecks,
  };

  res.status(statusCode).json(response);
});

export default router;