import { Router, Response } from 'express';
import { reportService } from '../services/report.service';
import { CreateReportRequest } from '../types/analytics.types';
import { RequestWithUser } from '../middleware/auth.middleware';
import { Logger } from '../utils/logger';

const router = Router();

/**
 * List reports
 */
router.get('/reports', async (req: RequestWithUser, res: Response) => {
  try {
    const { is_active, page = '1', limit = '20' } = req.query;

    const result = await reportService.listReports(
      req.user!.user_id,
      is_active !== undefined ? is_active === 'true' : undefined,
      parseInt(page as string),
      parseInt(limit as string)
    );

    res.json({
      success: true,
      data: result.reports,
      pagination: {
        page: parseInt(page as string),
        limit: parseInt(limit as string),
        total: result.total,
        totalPages: Math.ceil(result.total / parseInt(limit as string)),
      },
    });
  } catch (error) {
    Logger.error('Error listing reports', { error });
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * Get report by ID
 */
router.get('/reports/:reportId', async (req: RequestWithUser, res: Response) => {
  try {
    const { reportId } = req.params;

    const report = await reportService.getReport(reportId);

    if (!report) {
      return res.status(404).json({
        success: false,
        error: 'Report not found',
      });
    }

    res.json({
      success: true,
      data: report,
    });
  } catch (error) {
    Logger.error('Error fetching report', { error });
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * Run report manually
 */
router.post('/reports/:reportId/run', async (req: RequestWithUser, res: Response) => {
  try {
    const { reportId } = req.params;

    const history = await reportService.runReport(reportId);

    res.json({
      success: true,
      data: history,
      message: 'Report execution started',
    });
  } catch (error) {
    Logger.error('Error running report', { error });
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * Get report history
 */
router.get('/reports/:reportId/history', async (req: RequestWithUser, res: Response) => {
  try {
    const { reportId } = req.params;
    const { page = '1', limit = '20' } = req.query;

    const result = await reportService.getReportHistory(
      reportId,
      parseInt(page as string),
      parseInt(limit as string)
    );

    res.json({
      success: true,
      data: result.history,
      pagination: {
        page: parseInt(page as string),
        limit: parseInt(limit as string),
        total: result.total,
        totalPages: Math.ceil(result.total / parseInt(limit as string)),
      },
    });
  } catch (error) {
    Logger.error('Error fetching report history', { error });
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * Create report
 */
router.post('/reports', async (req: RequestWithUser, res: Response) => {
  try {
    const reportData: CreateReportRequest = req.body;

    const report = await reportService.createReport(req.user!.user_id, reportData);

    res.status(201).json({
      success: true,
      data: report,
      message: 'Report created successfully',
    });
  } catch (error) {
    Logger.error('Error creating report', { error });
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * Update report
 */
router.put('/reports/:reportId', async (req: RequestWithUser, res: Response) => {
  try {
    const { reportId } = req.params;
    const updates = req.body;

    const report = await reportService.updateReport(reportId, updates);

    res.json({
      success: true,
      data: report,
      message: 'Report updated successfully',
    });
  } catch (error) {
    Logger.error('Error updating report', { error });
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * Delete report
 */
router.delete('/reports/:reportId', async (req: RequestWithUser, res: Response) => {
  try {
    const { reportId } = req.params;

    await reportService.deleteReport(reportId);

    res.json({
      success: true,
      message: 'Report deleted successfully',
    });
  } catch (error) {
    Logger.error('Error deleting report', { error });
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * Export report to PDF/CSV
 */
router.post('/reports/:reportId/export', async (req: RequestWithUser, res: Response) => {
  try {
    const { reportId } = req.params;
    const { format = 'csv' } = req.body;

    const report = await reportService.getReport(reportId);
    if (!report) {
      return res.status(404).json({
        success: false,
        error: 'Report not found',
      });
    }

    // Update delivery config with requested format
    const reportWithFormat = { ...report, delivery_config: { ...report.delivery_config, format } };

    const history = await reportService.runReport(reportId);

    res.json({
      success: true,
      data: history,
      message: 'Report exported successfully',
    });
  } catch (error) {
    Logger.error('Error exporting report', { error });
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

export default router;
