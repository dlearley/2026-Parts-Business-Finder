import express, { Request, Response, NextFunction } from 'express';
import { authenticate } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { exportService } from '../services/exportService.js';

const router = express.Router();

router.use(authenticate);

// POST /api/v1/export/dashboard/:id - Export dashboard as PDF/CSV/Excel
router.post('/dashboard/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const { format, widgets } = req.body;
    const userId = req.user!.id;

    if (!['pdf', 'csv', 'xlsx'].includes(format)) {
      throw new AppError('Invalid export format. Supported: pdf, csv, xlsx', 400);
    }

    const result = await exportService.exportDashboard(id, userId, format, widgets);

    res.json({
      status: 'success',
      data: result,
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/v1/export/download/:exportId - Download exported file
router.get('/download/:exportId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { exportId } = req.params;
    const userId = req.user!.id;

    const file = await exportService.getExport(exportId, userId);

    res.setHeader('Content-Type', file.mimeType);
    res.setHeader('Content-Disposition', `attachment; filename="${file.filename}"`);
    res.send(file.data);
  } catch (error) {
    next(error);
  }
});

export default router;
