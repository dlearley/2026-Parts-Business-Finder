import { Router, Request, Response } from 'express';
import prisma from '../services/prisma.service';

const router = Router();

// Basic health check
router.get('/', async (req: Request, res: Response) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    environment: process.env.NODE_ENV || 'development',
  });
});

// Detailed health check
router.get('/detailed', async (req: Request, res: Response) => {
  try {
    // Check database connection
    await prisma.$queryRaw`SELECT 1`;
    const dbStatus = 'healthy';

    res.json({
      status: 'ok',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      environment: process.env.NODE_ENV || 'development',
      services: {
        database: dbStatus,
        stripe: process.env.STRIPE_SECRET_KEY ? 'configured' : 'not configured',
        email: process.env.SMTP_HOST ? 'configured' : 'not configured',
      },
      version: process.env.npm_package_version || '1.0.0',
    });
  } catch (error: any) {
    res.status(503).json({
      status: 'error',
      timestamp: new Date().toISOString(),
      error: 'Service unavailable',
      services: {
        database: 'unhealthy',
        stripe: process.env.STRIPE_SECRET_KEY ? 'configured' : 'not configured',
      },
    });
  }
});

// Readiness check
router.get('/ready', async (req: Request, res: Response) => {
  try {
    // Check if database is ready
    await prisma.$queryRaw`SELECT 1`;

    res.status(200).json({
      status: 'ready',
    });
  } catch (error) {
    res.status(503).json({
      status: 'not ready',
      error: 'Database connection failed',
    });
  }
});

// Liveness check
router.get('/live', (req: Request, res: Response) => {
  res.status(200).json({
    status: 'alive',
  });
});

export default router;
