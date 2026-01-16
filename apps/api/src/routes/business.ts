import { Router, Request, Response } from 'express';
import { ApiResponse } from '@pbf/types';

const router = Router();

/**
 * GET /api/v1/businesses
 * Get all businesses with pagination
 */
router.get('/', async (req: Request, res: Response) => {
  const response: ApiResponse = {
    success: true,
    data: {
      message: 'Businesses endpoint - Coming in Phase 1',
      businesses: [],
    },
  };
  res.json(response);
});

/**
 * POST /api/v1/businesses/search
 * Search businesses with filters
 */
router.post('/search', async (req: Request, res: Response) => {
  const response: ApiResponse = {
    success: true,
    data: {
      message: 'Business search endpoint - Coming in Phase 1',
      results: [],
    },
  };
  res.json(response);
});

/**
 * GET /api/v1/businesses/:id
 * Get business by ID
 */
router.get('/:id', async (req: Request, res: Response) => {
  const response: ApiResponse = {
    success: true,
    data: {
      message: 'Get business endpoint - Coming in Phase 1',
      id: req.params.id,
    },
  };
  res.json(response);
});

export default router;