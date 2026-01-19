import { Router, Response } from 'express';
import { dashboardService } from '../services/dashboard.service';
import { CreateDashboardRequest, CreateWidgetRequest, UpdateDashboardRequest } from '../types/analytics.types';
import { RequestWithUser } from '../middleware/auth.middleware';
import { Logger } from '../utils/logger';

const router = Router();

/**
 * List dashboards
 */
router.get('/dashboards', async (req: RequestWithUser, res: Response) => {
  try {
    const { template_type, page = '1', limit = '20' } = req.query;

    const result = await dashboardService.listDashboards(
      req.user!.user_id,
      req.user!.role,
      template_type as any,
      parseInt(page as string),
      parseInt(limit as string)
    );

    res.json({
      success: true,
      data: result.dashboards,
      pagination: {
        page: parseInt(page as string),
        limit: parseInt(limit as string),
        total: result.total,
        totalPages: Math.ceil(result.total / parseInt(limit as string)),
      },
    });
  } catch (error) {
    Logger.error('Error listing dashboards', { error });
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * Get dashboard templates
 */
router.get('/dashboards/templates', async (req: RequestWithUser, res: Response) => {
  try {
    const templates = await dashboardService.getDashboardTemplates(req.user!.role);

    res.json({
      success: true,
      data: templates,
    });
  } catch (error) {
    Logger.error('Error fetching dashboard templates', { error });
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * Get dashboard by ID
 */
router.get('/dashboards/:dashboardId', async (req: RequestWithUser, res: Response) => {
  try {
    const { dashboardId } = req.params;

    const dashboard = await dashboardService.getDashboard(
      dashboardId,
      req.user!.user_id,
      req.user!.role
    );

    if (!dashboard) {
      return res.status(404).json({
        success: false,
        error: 'Dashboard not found',
      });
    }

    res.json({
      success: true,
      data: dashboard,
    });
  } catch (error) {
    Logger.error('Error fetching dashboard', { error });
    if (error instanceof Error && error.message === 'Access denied to dashboard') {
      return res.status(403).json({
        success: false,
        error: 'Access denied',
      });
    }
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * Get dashboard with data
 */
router.get('/dashboards/:dashboardId/data', async (req: RequestWithUser, res: Response) => {
  try {
    const { dashboardId } = req.params;

    const dashboard = await dashboardService.getDashboardData(
      dashboardId,
      req.user!.user_id,
      req.user!.role
    );

    if (!dashboard) {
      return res.status(404).json({
        success: false,
        error: 'Dashboard not found',
      });
    }

    res.json({
      success: true,
      data: dashboard,
    });
  } catch (error) {
    Logger.error('Error fetching dashboard data', { error });
    if (error instanceof Error && error.message === 'Access denied to dashboard') {
      return res.status(403).json({
        success: false,
        error: 'Access denied',
      });
    }
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * Create dashboard
 */
router.post('/dashboards', async (req: RequestWithUser, res: Response) => {
  try {
    const dashboardData: CreateDashboardRequest = req.body;

    const dashboard = await dashboardService.createDashboard(
      req.user!.user_id,
      dashboardData
    );

    res.status(201).json({
      success: true,
      data: dashboard,
      message: 'Dashboard created successfully',
    });
  } catch (error) {
    Logger.error('Error creating dashboard', { error });
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * Update dashboard
 */
router.put('/dashboards/:dashboardId', async (req: RequestWithUser, res: Response) => {
  try {
    const { dashboardId } = req.params;
    const updates: UpdateDashboardRequest = req.body;

    const dashboard = await dashboardService.updateDashboard(
      dashboardId,
      req.user!.user_id,
      updates
    );

    res.json({
      success: true,
      data: dashboard,
      message: 'Dashboard updated successfully',
    });
  } catch (error) {
    Logger.error('Error updating dashboard', { error });
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * Delete dashboard
 */
router.delete('/dashboards/:dashboardId', async (req: RequestWithUser, res: Response) => {
  try {
    const { dashboardId } = req.params;

    await dashboardService.deleteDashboard(dashboardId, req.user!.user_id);

    res.json({
      success: true,
      message: 'Dashboard deleted successfully',
    });
  } catch (error) {
    Logger.error('Error deleting dashboard', { error });
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * Clone dashboard template
 */
router.post('/dashboards/:templateId/clone', async (req: RequestWithUser, res: Response) => {
  try {
    const { templateId } = req.params;
    const { name } = req.body;

    const dashboard = await dashboardService.cloneDashboardTemplate(
      templateId,
      req.user!.user_id,
      name
    );

    res.status(201).json({
      success: true,
      data: dashboard,
      message: 'Dashboard cloned successfully',
    });
  } catch (error) {
    Logger.error('Error cloning dashboard', { error });
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * Create widget
 */
router.post('/dashboards/:dashboardId/widgets', async (req: RequestWithUser, res: Response) => {
  try {
    const { dashboardId } = req.params;
    const widgetData: CreateWidgetRequest = req.body;

    const widget = await dashboardService.createWidget(dashboardId, widgetData);

    res.status(201).json({
      success: true,
      data: widget,
      message: 'Widget created successfully',
    });
  } catch (error) {
    Logger.error('Error creating widget', { error });
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * Update widget
 */
router.put('/widgets/:widgetId', async (req: RequestWithUser, res: Response) => {
  try {
    const { widgetId } = req.params;
    const updates = req.body;

    const widget = await dashboardService.updateWidget(widgetId, updates);

    res.json({
      success: true,
      data: widget,
      message: 'Widget updated successfully',
    });
  } catch (error) {
    Logger.error('Error updating widget', { error });
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * Delete widget
 */
router.delete('/widgets/:widgetId', async (req: RequestWithUser, res: Response) => {
  try {
    const { widgetId } = req.params;

    await dashboardService.deleteWidget(widgetId);

    res.json({
      success: true,
      message: 'Widget deleted successfully',
    });
  } catch (error) {
    Logger.error('Error deleting widget', { error });
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

export default router;
