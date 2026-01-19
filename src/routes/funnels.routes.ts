import { Router, Response } from 'express';
import { funnelService } from '../services/funnel.service';
import { CreateFunnelRequest } from '../types/analytics.types';
import { RequestWithUser } from '../middleware/auth.middleware';
import { Logger } from '../utils/logger';

const router = Router();

/**
 * List funnels
 */
router.get('/funnels', async (req: RequestWithUser, res: Response) => {
  try {
    const { page = '1', limit = '20' } = req.query;

    const result = await funnelService.listFunnels(
      req.user!.user_id,
      parseInt(page as string),
      parseInt(limit as string)
    );

    res.json({
      success: true,
      data: result.funnels,
      pagination: {
        page: parseInt(page as string),
        limit: parseInt(limit as string),
        total: result.total,
        totalPages: Math.ceil(result.total / parseInt(limit as string)),
      },
    });
  } catch (error) {
    Logger.error('Error listing funnels', { error });
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * Get funnel by ID
 */
router.get('/funnels/:funnelId', async (req: RequestWithUser, res: Response) => {
  try {
    const { funnelId } = req.params;

    const funnel = await funnelService.getFunnel(funnelId);

    if (!funnel) {
      return res.status(404).json({
        success: false,
        error: 'Funnel not found',
      });
    }

    res.json({
      success: true,
      data: funnel,
    });
  } catch (error) {
    Logger.error('Error fetching funnel', { error });
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * Analyze funnel
 */
router.get('/funnels/:funnelId/analyze', async (req: RequestWithUser, res: Response) => {
  try {
    const { funnelId } = req.params;
    const { from, to } = req.query;

    const startDate = from ? new Date(from as string) : undefined;
    const endDate = to ? new Date(to as string) : undefined;

    const result = await funnelService.analyzeFunnel(funnelId, startDate, endDate);

    res.json({
      success: true,
      data: result,
    });
  } catch (error) {
    Logger.error('Error analyzing funnel', { error });
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * Get funnel drop-off details
 */
router.get('/funnels/:funnelId/dropoff/:stepIndex', async (req: RequestWithUser, res: Response) => {
  try {
    const { funnelId, stepIndex } = req.params;
    const { from, to } = req.query;

    const startDate = from ? new Date(from as string) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const endDate = to ? new Date(to as string) : new Date();

    const result = await funnelService.getDropOffDetails(
      funnelId,
      parseInt(stepIndex),
      startDate,
      endDate
    );

    res.json({
      success: true,
      data: result,
    });
  } catch (error) {
    Logger.error('Error fetching drop-off details', { error });
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * Get funnel performance over time
 */
router.get('/funnels/:funnelId/performance', async (req: RequestWithUser, res: Response) => {
  try {
    const { funnelId } = req.params;
    const { from, to, time_bucket = 'week' } = req.query;

    const startDate = from ? new Date(from as string) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const endDate = to ? new Date(to as string) : new Date();

    const result = await funnelService.getFunnelPerformance(
      funnelId,
      startDate,
      endDate,
      time_bucket as 'day' | 'week'
    );

    res.json({
      success: true,
      data: result,
    });
  } catch (error) {
    Logger.error('Error fetching funnel performance', { error });
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * Create funnel
 */
router.post('/funnels', async (req: RequestWithUser, res: Response) => {
  try {
    const funnelData: CreateFunnelRequest = req.body;

    const funnel = await funnelService.createFunnel(req.user!.user_id, funnelData);

    res.status(201).json({
      success: true,
      data: funnel,
      message: 'Funnel created successfully',
    });
  } catch (error) {
    Logger.error('Error creating funnel', { error });
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * Delete funnel
 */
router.delete('/funnels/:funnelId', async (req: RequestWithUser, res: Response) => {
  try {
    const { funnelId } = req.params;

    await funnelService.deleteFunnel(funnelId);

    res.json({
      success: true,
      message: 'Funnel deleted successfully',
    });
  } catch (error) {
    Logger.error('Error deleting funnel', { error });
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * Track funnel completion
 */
router.post('/funnels/:funnelId/track', async (req: RequestWithUser, res: Response) => {
  try {
    const { funnelId } = req.params;
    const { user_id, session_id, step_index, step_event_type, properties } = req.body;

    await funnelService.trackFunnelCompletion(
      funnelId,
      user_id,
      session_id,
      step_index,
      step_event_type,
      properties
    );

    res.json({
      success: true,
      message: 'Funnel completion tracked successfully',
    });
  } catch (error) {
    Logger.error('Error tracking funnel completion', { error });
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

export default router;
