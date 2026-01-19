import { Router, Response } from 'express';
import { alertService } from '../services/alert.service';
import { CreateAlertRequest } from '../types/analytics.types';
import { RequestWithUser } from '../middleware/auth.middleware';
import { Logger } from '../utils/logger';

const router = Router();

/**
 * List alert rules
 */
router.get('/alerts', async (req: RequestWithUser, res: Response) => {
  try {
    const { is_active, severity, page = '1', limit = '20' } = req.query;

    const result = await alertService.listAlertRules(
      req.user!.user_id,
      is_active !== undefined ? is_active === 'true' : undefined,
      severity as any,
      parseInt(page as string),
      parseInt(limit as string)
    );

    res.json({
      success: true,
      data: result.alerts,
      pagination: {
        page: parseInt(page as string),
        limit: parseInt(limit as string),
        total: result.total,
        totalPages: Math.ceil(result.total / parseInt(limit as string)),
      },
    });
  } catch (error) {
    Logger.error('Error listing alerts', { error });
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * Get alert rule by ID
 */
router.get('/alerts/:alertId', async (req: RequestWithUser, res: Response) => {
  try {
    const { alertId } = req.params;

    const alert = await alertService.getAlertRule(alertId);

    if (!alert) {
      return res.status(404).json({
        success: false,
        error: 'Alert not found',
      });
    }

    res.json({
      success: true,
      data: alert,
    });
  } catch (error) {
    Logger.error('Error fetching alert', { error });
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * Create alert rule
 */
router.post('/alerts', async (req: RequestWithUser, res: Response) => {
  try {
    const alertData: CreateAlertRequest = req.body;

    const alert = await alertService.createAlertRule(req.user!.user_id, alertData);

    res.status(201).json({
      success: true,
      data: alert,
      message: 'Alert created successfully',
    });
  } catch (error) {
    Logger.error('Error creating alert', { error });
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * Update alert rule
 */
router.put('/alerts/:alertId', async (req: RequestWithUser, res: Response) => {
  try {
    const { alertId } = req.params;
    const updates = req.body;

    const alert = await alertService.updateAlertRule(alertId, updates);

    res.json({
      success: true,
      data: alert,
      message: 'Alert updated successfully',
    });
  } catch (error) {
    Logger.error('Error updating alert', { error });
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * Delete alert rule
 */
router.delete('/alerts/:alertId', async (req: RequestWithUser, res: Response) => {
  try {
    const { alertId } = req.params;

    await alertService.deleteAlertRule(alertId);

    res.json({
      success: true,
      message: 'Alert deleted successfully',
    });
  } catch (error) {
    Logger.error('Error deleting alert', { error });
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * Check alert condition (manual trigger)
 */
router.post('/alerts/:alertId/check', async (req: RequestWithUser, res: Response) => {
  try {
    const { alertId } = req.params;

    const triggered = await alertService.checkAlertCondition(alertId);

    res.json({
      success: true,
      data: { triggered },
      message: triggered ? 'Alert triggered' : 'Alert condition not met',
    });
  } catch (error) {
    Logger.error('Error checking alert', { error });
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * Get alert notifications
 */
router.get('/alerts/:alertId/notifications', async (req: RequestWithUser, res: Response) => {
  try {
    const { alertId } = req.params;
    const { page = '1', limit = '50' } = req.query;

    const result = await alertService.getAlertNotifications(
      alertId,
      parseInt(page as string),
      parseInt(limit as string)
    );

    res.json({
      success: true,
      data: result.notifications,
      pagination: {
        page: parseInt(page as string),
        limit: parseInt(limit as string),
        total: result.total,
        totalPages: Math.ceil(result.total / parseInt(limit as string)),
      },
    });
  } catch (error) {
    Logger.error('Error fetching alert notifications', { error });
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

export default router;
