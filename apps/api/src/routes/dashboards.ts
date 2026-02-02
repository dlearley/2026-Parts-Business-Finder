import express, { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { dashboardService } from '../services/dashboardService.js';
import { authenticate } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';

const router = express.Router();

// All dashboard routes require authentication
router.use(authenticate);

// Validation schemas
const createDashboardSchema = z.object({
  name: z.string().min(1).max(255),
  description: z.string().optional(),
  dashboard_type: z.enum(['executive', 'parts', 'search', 'funnel', 'vendor', 'financial', 'custom']),
  config: z.record(z.any()).optional(),
  is_template: z.boolean().optional(),
});

const updateDashboardSchema = z.object({
  name: z.string().min(1).max(255).optional(),
  description: z.string().optional(),
  config: z.record(z.any()).optional(),
});

const shareDashboardSchema = z.object({
  shares: z.array(z.object({
    shared_with_user_id: z.string().optional(),
    shared_with_team_id: z.string().optional(),
    permission: z.enum(['view', 'edit']),
  })),
});

// GET /api/v1/dashboards - List all dashboards user has access to
router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.id;
    const dashboards = await dashboardService.list(userId);
    
    res.json({
      status: 'success',
      data: dashboards,
      count: dashboards.length,
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/v1/dashboards/:id - Get dashboard by ID
router.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const userId = req.user!.id;
    
    const dashboard = await dashboardService.getById(id, userId);
    
    res.json({
      status: 'success',
      data: dashboard,
    });
  } catch (error) {
    next(error);
  }
});

// POST /api/v1/dashboards - Create new dashboard
router.post('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.id;
    
    const validatedData = createDashboardSchema.parse(req.body);
    
    const dashboard = await dashboardService.create({
      ...validatedData,
      owner_id: userId,
    });
    
    res.status(201).json({
      status: 'success',
      data: dashboard,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      next(new AppError('Invalid request data: ' + error.errors.map(e => e.message).join(', '), 400));
    } else {
      next(error);
    }
  }
});

// PUT /api/v1/dashboards/:id - Update dashboard
router.put('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const userId = req.user!.id;
    
    const validatedData = updateDashboardSchema.parse(req.body);
    
    const dashboard = await dashboardService.update(id, userId, validatedData);
    
    res.json({
      status: 'success',
      data: dashboard,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      next(new AppError('Invalid request data: ' + error.errors.map(e => e.message).join(', '), 400));
    } else {
      next(error);
    }
  }
});

// DELETE /api/v1/dashboards/:id - Delete dashboard
router.delete('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const userId = req.user!.id;
    
    await dashboardService.delete(id, userId);
    
    res.json({
      status: 'success',
      message: 'Dashboard deleted successfully',
    });
  } catch (error) {
    next(error);
  }
});

// POST /api/v1/dashboards/:id/share - Share dashboard with users/teams
router.post('/:id/share', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const userId = req.user!.id;
    
    const validatedData = shareDashboardSchema.parse(req.body);
    
    await dashboardService.share(id, userId, validatedData.shares.map(share => ({
      dashboard_id: id,
      ...share,
    })));
    
    res.json({
      status: 'success',
      message: 'Dashboard shared successfully',
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      next(new AppError('Invalid request data: ' + error.errors.map(e => e.message).join(', '), 400));
    } else {
      next(error);
    }
  }
});

// GET /api/v1/dashboards/:id/shares - List who dashboard is shared with
router.get('/:id/shares', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const userId = req.user!.id;
    
    const shares = await dashboardService.getShares(id, userId);
    
    res.json({
      status: 'success',
      data: shares,
    });
  } catch (error) {
    next(error);
  }
});

export default router;
