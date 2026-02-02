import express, { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { authenticate } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { reportService } from '../services/reportService.js';

const router = express.Router();

router.use(authenticate);

const scheduleReportSchema = z.object({
  dashboard_id: z.string().uuid(),
  frequency: z.enum(['daily', 'weekly', 'monthly']),
  delivery_emails: z.array(z.string().email()).optional(),
  delivery_slack_channels: z.array(z.string()).optional(),
  widget_ids: z.array(z.string().uuid()).optional(),
});

// GET /api/v1/reports/scheduled - List scheduled reports
router.get('/scheduled', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.id;
    const reports = await reportService.listScheduled(userId);

    res.json({
      status: 'success',
      data: reports,
    });
  } catch (error) {
    next(error);
  }
});

// POST /api/v1/reports/schedule - Schedule a new report
router.post('/schedule', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.id;
    const validatedData = scheduleReportSchema.parse(req.body);

    const report = await reportService.schedule({
      ...validatedData,
      created_by_user_id: userId,
    });

    res.status(201).json({
      status: 'success',
      data: report,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      next(new AppError('Invalid request data: ' + error.errors.map(e => e.message).join(', '), 400));
    } else {
      next(error);
    }
  }
});

// PUT /api/v1/reports/scheduled/:id - Update scheduled report
router.put('/scheduled/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const userId = req.user!.id;

    const report = await reportService.updateScheduled(id, userId, req.body);

    res.json({
      status: 'success',
      data: report,
    });
  } catch (error) {
    next(error);
  }
});

// DELETE /api/v1/reports/scheduled/:id - Delete scheduled report
router.delete('/scheduled/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const userId = req.user!.id;

    await reportService.deleteScheduled(id, userId);

    res.json({
      status: 'success',
      message: 'Scheduled report deleted successfully',
    });
  } catch (error) {
    next(error);
  }
});

export default router;
