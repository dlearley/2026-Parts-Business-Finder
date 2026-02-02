import express, { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { metricsService } from '../services/metricsService.js';
import { authenticate } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';

const router = express.Router();

// All metrics routes require authentication
router.use(authenticate);

// Validation schemas
const metricQuerySchema = z.object({
  start_date: z.string().transform(str => new Date(str)),
  end_date: z.string().transform(str => new Date(str)),
  granularity: z.enum(['hourly', 'daily', 'weekly', 'monthly']).default('daily'),
  filters: z.record(z.any()).optional(),
});

// GET /api/v1/metrics/:metric_key - Get specific metric data
router.get('/:metric_key', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { metric_key } = req.params;
    
    // Default to last 30 days if not specified
    const defaultStartDate = new Date();
    defaultStartDate.setDate(defaultStartDate.getDate() - 30);
    
    const query = {
      start_date: req.query.start_date 
        ? new Date(req.query.start_date as string)
        : defaultStartDate,
      end_date: req.query.end_date 
        ? new Date(req.query.end_date as string)
        : new Date(),
      granularity: (req.query.granularity as any) || 'daily',
      filters: req.query.filters 
        ? JSON.parse(req.query.filters as string)
        : undefined,
    };

    const result = await metricsService.getMetric(metric_key, query);
    
    res.json({
      status: 'success',
      data: result,
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/v1/metrics/conversions/funnel - Get conversion funnel data
router.get('/conversions/funnel', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const defaultStartDate = new Date();
    defaultStartDate.setDate(defaultStartDate.getDate() - 30);
    
    const query = {
      start_date: req.query.start_date 
        ? new Date(req.query.start_date as string)
        : defaultStartDate,
      end_date: req.query.end_date 
        ? new Date(req.query.end_date as string)
        : new Date(),
      granularity: 'daily' as const,
      filters: req.query.filters 
        ? JSON.parse(req.query.filters as string)
        : undefined,
    };

    const result = await metricsService.getConversionFunnel(query);
    
    res.json({
      status: 'success',
      data: result,
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/v1/metrics/trending/parts - Get trending parts
router.get('/trending/parts', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const limit = parseInt(req.query.limit as string) || 10;
    const timeframe = (req.query.timeframe as any) || '7d';
    const metric = (req.query.metric as any) || 'searches';

    const result = await metricsService.getTrendingParts(limit, timeframe, metric);
    
    res.json({
      status: 'success',
      data: {
        parts: result,
        timeframe,
        metric,
      },
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/v1/metrics/vendor/performance - Get vendor performance metrics
router.get('/vendor/performance', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const defaultStartDate = new Date();
    defaultStartDate.setDate(defaultStartDate.getDate() - 30);
    
    const query = {
      start_date: req.query.start_date 
        ? new Date(req.query.start_date as string)
        : defaultStartDate,
      end_date: req.query.end_date 
        ? new Date(req.query.end_date as string)
        : new Date(),
      granularity: 'daily' as const,
      filters: req.query.filters 
        ? JSON.parse(req.query.filters as string)
        : undefined,
    };

    const result = await metricsService.getVendorPerformance(query);
    
    res.json({
      status: 'success',
      data: {
        vendors: result,
      },
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/v1/metrics/search/top-queries - Get top search queries
router.get('/search/top-queries', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const limit = parseInt(req.query.limit as string) || 20;
    const timeframe = (req.query.timeframe as any) || '7d';

    const result = await metricsService.getTopSearchQueries(limit, timeframe);
    
    res.json({
      status: 'success',
      data: {
        queries: result,
        timeframe,
      },
    });
  } catch (error) {
    next(error);
  }
});

// POST /api/v1/metrics/cache/invalidate - Invalidate metric cache (admin only)
router.post('/cache/invalidate', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const pattern = req.body.pattern;
    const count = await metricsService.invalidateCache(pattern);
    
    res.json({
      status: 'success',
      message: `Invalidated ${count} cache entries`,
    });
  } catch (error) {
    next(error);
  }
});

export default router;
