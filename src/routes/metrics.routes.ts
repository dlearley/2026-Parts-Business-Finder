import { Router, Response } from 'express';
import { metricsService } from '../services/metrics.service';
import { MetricQuery, TrendingMetric } from '../types/analytics.types';
import { Logger } from '../utils/logger';
import { RequestWithUser } from '../middleware/auth.middleware';

const router = Router();

/**
 * Get metric data
 */
router.get('/metrics/:metricKey', async (req: RequestWithUser, res: Response) => {
  try {
    const { metricKey } = req.params;
    const { from, to, dimensions, aggregation, time_bucket } = req.query;

    const startDate = from ? new Date(from as string) : new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const endDate = to ? new Date(to as string) : new Date();

    const query: MetricQuery = {
      metric_key: metricKey,
      time_range: { start: startDate, end: endDate },
      dimensions: dimensions as string[] | undefined,
      aggregation_type: (aggregation as any) || undefined,
      time_bucket: (time_bucket as any) || undefined,
    };

    const data = await metricsService.queryMetrics(query);

    res.json({
      success: true,
      data,
    });
  } catch (error) {
    Logger.error('Error fetching metric', { error });
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * Get current metric value
 */
router.get('/metrics/:metricKey/current', async (req: RequestWithUser, res: Response) => {
  try {
    const { metricKey } = req.params;
    const dimensions = req.query.dimensions ? JSON.parse(req.query.dimensions as string) : undefined;

    const value = await metricsService.getCurrentMetricValue(metricKey, dimensions);

    res.json({
      success: true,
      data: { value },
    });
  } catch (error) {
    Logger.error('Error fetching current metric', { error });
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * Get trending metric with comparison
 */
router.get('/metrics/:metricKey/trending', async (req: RequestWithUser, res: Response) => {
  try {
    const { metricKey } = req.params;
    const { from, to } = req.query;

    const startDate = from ? new Date(from as string) : new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const endDate = to ? new Date(to as string) : new Date();

    const trending = await metricsService.getTrendingMetric(
      metricKey,
      { start: startDate, end: endDate }
    );

    res.json({
      success: true,
      data: trending,
    });
  } catch (error) {
    Logger.error('Error fetching trending metric', { error });
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * Get metrics by dimension
 */
router.get('/metrics/:metricKey/by-dimension/:dimension', async (req: RequestWithUser, res: Response) => {
  try {
    const { metricKey, dimension } = req.params;
    const { from, to, aggregation } = req.query;

    const startDate = from ? new Date(from as string) : new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const endDate = to ? new Date(to as string) : new Date();

    const data = await metricsService.getMetricsByDimension(
      metricKey,
      dimension,
      startDate,
      endDate,
      (aggregation as any) || 'sum'
    );

    res.json({
      success: true,
      data,
    });
  } catch (error) {
    Logger.error('Error fetching metrics by dimension', { error });
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * Get multiple metrics at once
 */
router.post('/metrics/bulk', async (req: RequestWithUser, res: Response) => {
  try {
    const { queries } = req.body;

    const data = await metricsService.getMetricsBulk(queries);

    res.json({
      success: true,
      data,
    });
  } catch (error) {
    Logger.error('Error fetching bulk metrics', { error });
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * Record a metric
 */
router.post('/metrics', async (req: RequestWithUser, res: Response) => {
  try {
    const { metric_key, value, dimensions, tags, organization_id, user_id } = req.body;

    await metricsService.recordMetric(
      metric_key,
      value,
      dimensions,
      tags,
      organization_id,
      user_id
    );

    res.status(201).json({
      success: true,
      message: 'Metric recorded successfully',
    });
  } catch (error) {
    Logger.error('Error recording metric', { error });
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * Record multiple metrics in batch
 */
router.post('/metrics/batch', async (req: RequestWithUser, res: Response) => {
  try {
    const { metrics } = req.body;

    await metricsService.recordMetricsBatch(metrics);

    res.status(201).json({
      success: true,
      message: `${metrics.length} metrics recorded successfully`,
    });
  } catch (error) {
    Logger.error('Error recording batch metrics', { error });
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * Get all metric keys
 */
router.get('/metrics', async (req: RequestWithUser, res: Response) => {
  try {
    const { limit } = req.query;

    const keys = await metricsService.getMetricKeys(limit ? parseInt(limit as string) : 100);

    res.json({
      success: true,
      data: keys,
    });
  } catch (error) {
    Logger.error('Error fetching metric keys', { error });
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

export default router;
