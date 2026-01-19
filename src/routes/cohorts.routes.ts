import { Router, Response } from 'express';
import { cohortService } from '../services/cohort.service';
import { CreateCohortRequest } from '../types/analytics.types';
import { RequestWithUser } from '../middleware/auth.middleware';
import { Logger } from '../utils/logger';

const router = Router();

/**
 * List cohorts
 */
router.get('/cohorts', async (req: RequestWithUser, res: Response) => {
  try {
    const { page = '1', limit = '20' } = req.query;

    const result = await cohortService.listCohorts(
      req.user!.user_id,
      parseInt(page as string),
      parseInt(limit as string)
    );

    res.json({
      success: true,
      data: result.cohorts,
      pagination: {
        page: parseInt(page as string),
        limit: parseInt(limit as string),
        total: result.total,
        totalPages: Math.ceil(result.total / parseInt(limit as string)),
      },
    });
  } catch (error) {
    Logger.error('Error listing cohorts', { error });
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * Get cohort by ID
 */
router.get('/cohorts/:cohortId', async (req: RequestWithUser, res: Response) => {
  try {
    const { cohortId } = req.params;

    const cohort = await cohortService.getCohort(cohortId);

    if (!cohort) {
      return res.status(404).json({
        success: false,
        error: 'Cohort not found',
      });
    }

    res.json({
      success: true,
      data: cohort,
    });
  } catch (error) {
    Logger.error('Error fetching cohort', { error });
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * Analyze cohort retention
 */
router.get('/cohorts/:cohortId/retention', async (req: RequestWithUser, res: Response) => {
  try {
    const { cohortId } = req.params;
    const { periods = '12', period_type = 'week' } = req.query;

    const analysis = await cohortService.analyzeCohortRetention(
      cohortId,
      parseInt(periods as string),
      period_type as 'day' | 'week' | 'month'
    );

    res.json({
      success: true,
      data: analysis,
    });
  } catch (error) {
    Logger.error('Error analyzing cohort retention', { error });
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * Compare cohorts
 */
router.post('/cohorts/compare', async (req: RequestWithUser, res: Response) => {
  try {
    const { cohort_ids, period_type = 'week' } = req.body;

    const comparison = await cohortService.compareCohorts(
      cohort_ids,
      period_type as 'day' | 'week' | 'month'
    );

    res.json({
      success: true,
      data: comparison,
    });
  } catch (error) {
    Logger.error('Error comparing cohorts', { error });
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * Get cohort metrics
 */
router.get('/cohorts/:cohortId/metrics', async (req: RequestWithUser, res: Response) => {
  try {
    const { cohortId } = req.params;
    const { metric_names, period_type = 'week', periods = '12' } = req.query;

    const metrics = await cohortService.getCohortMetrics(
      cohortId,
      JSON.parse(metric_names as string),
      period_type as 'day' | 'week' | 'month',
      parseInt(periods as string)
    );

    res.json({
      success: true,
      data: metrics,
    });
  } catch (error) {
    Logger.error('Error fetching cohort metrics', { error });
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * Get top performing cohorts
 */
router.get('/cohorts/top', async (req: RequestWithUser, res: Response) => {
  try {
    const { period_type = 'week', periods = '4', limit = '10' } = req.query;

    const cohorts = await cohortService.getTopPerformingCohorts(
      period_type as 'day' | 'week' | 'month',
      parseInt(periods as string),
      parseInt(limit as string)
    );

    res.json({
      success: true,
      data: cohorts,
    });
  } catch (error) {
    Logger.error('Error fetching top cohorts', { error });
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * Create cohort
 */
router.post('/cohorts', async (req: RequestWithUser, res: Response) => {
  try {
    const cohortData: CreateCohortRequest = req.body;

    const cohort = await cohortService.createCohort(req.user!.user_id, cohortData);

    res.status(201).json({
      success: true,
      data: cohort,
      message: 'Cohort created successfully',
    });
  } catch (error) {
    Logger.error('Error creating cohort', { error });
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * Delete cohort
 */
router.delete('/cohorts/:cohortId', async (req: RequestWithUser, res: Response) => {
  try {
    const { cohortId } = req.params;

    await cohortService.deleteCohort(cohortId);

    res.json({
      success: true,
      message: 'Cohort deleted successfully',
    });
  } catch (error) {
    Logger.error('Error deleting cohort', { error });
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * Track cohort activity
 */
router.post('/cohorts/track-activity', async (req: RequestWithUser, res: Response) => {
  try {
    const { user_id, activity_date, properties } = req.body;

    await cohortService.trackCohortActivity(
      user_id,
      new Date(activity_date),
      properties
    );

    res.json({
      success: true,
      message: 'Cohort activity tracked successfully',
    });
  } catch (error) {
    Logger.error('Error tracking cohort activity', { error });
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

export default router;
