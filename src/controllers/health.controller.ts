import { Request, Response } from 'express';

/**
 * Health Check Controller
 * Handles all health-related endpoints for monitoring and Kubernetes probes
 */
export class HealthController {
  /**
   * GET /health
   * General health check endpoint
   */
  public getHealth = async (req: Request, res: Response): Promise<void> => {
    const startTime = Date.now();
    
    try {
      const uptime = Math.floor(process.uptime());
      
      const healthData = {
        status: 'healthy',
        timestamp: new Date().toISOString(),
        uptime,
        version: '0.1.0',
        environment: process.env.NODE_ENV || 'development',
        memory: {
          used: Math.round(process.memoryUsage().heapUsed / 1024 / 1024),
          total: Math.round(process.memoryUsage().heapTotal / 1024 / 1024),
          unit: 'MB'
        },
        responseTime: Date.now() - startTime
      };

      res.json({
        success: true,
        data: healthData,
        metadata: {
          requestId: req.id,
          timestamp: new Date().toISOString()
        }
      });
    } catch (error) {
      res.status(503).json({
        success: false,
        error: {
          code: 'HEALTH_CHECK_FAILED',
          message: 'Health check failed',
          requestId: req.id,
          statusCode: 503
        },
        metadata: {
          requestId: req.id,
          timestamp: new Date().toISOString()
        }
      });
    }
  };

  /**
   * GET /health/live
   * Kubernetes liveness probe
   */
  public getHealthLive = (req: Request, res: Response): void => {
    res.status(200).json({
      status: 'alive',
      timestamp: new Date().toISOString()
    });
  };

  /**
   * GET /health/ready
   * Kubernetes readiness probe
   */
  public getHealthReady = (req: Request, res: Response): void => {
    // Basic readiness check - could be enhanced to check database connectivity
    res.status(200).json({
      status: 'ready',
      timestamp: new Date().toISOString()
    });
  };
}