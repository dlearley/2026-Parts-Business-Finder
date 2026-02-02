import express, { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { authenticate } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { alertService } from '../services/alertService.js';

const router = express.Router();

router.use(authenticate);

const createAlertSchema = z.object({
  metric_key: z.string(),
  condition: z.enum(['>', '<', '>=', '<=', '==']),
  threshold: z.number(),
  notify_via: z.array(z.enum(['email', 'slack', 'in_app'])),
});

// GET /api/v1/alerts - List all alerts for user
router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.id;
    const alerts = await alertService.list(userId);

    res.json({
      status: 'success',
      data: alerts,
    });
  } catch (error) {
    next(error);
  }
});

// POST /api/v1/alerts - Create new alert
router.post('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.id;
    const validatedData = createAlertSchema.parse(req.body);

    const alert = await alertService.create({
      ...validatedData,
      created_by_user_id: userId,
    });

    res.status(201).json({
      status: 'success',
      data: alert,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      next(new AppError('Invalid request data: ' + error.errors.map(e => e.message).join(', '), 400));
    } else {
      next(error);
    }
  }
});

// PUT /api/v1/alerts/:id - Update alert
router.put('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const userId = req.user!.id;

    const alert = await alertService.update(id, userId, req.body);

    res.json({
      status: 'success',
      data: alert,
    });
  } catch (error) {
    next(error);
  }
});

// DELETE /api/v1/alerts/:id - Delete alert
router.delete('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const userId = req.user!.id;

    await alertService.delete(id, userId);

    res.json({
      status: 'success',
      message: 'Alert deleted successfully',
    });
  } catch (error) {
    next(error);
  }
});

// POST /api/v1/alerts/:id/toggle - Toggle alert active status
router.post('/:id/toggle', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const userId = req.user!.id;

    const alert = await alertService.toggleActive(id, userId);

    res.json({
      status: 'success',
      data: alert,
    });
  } catch (error) {
    next(error);
  }
});

export default router;
