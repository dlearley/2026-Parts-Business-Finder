import { Router, Request, Response } from 'express';
import { ApiResponse } from '@pbf/types';

const router = Router();

/**
 * GET /api/v1/users
 * Get all users with pagination
 */
router.get('/', async (req: Request, res: Response) => {
  const response: ApiResponse = {
    success: true,
    data: {
      message: 'Users endpoint - Coming in Phase 1',
      users: [],
    },
  };
  res.json(response);
});

/**
 * GET /api/v1/users/:id
 * Get user by ID
 */
router.get('/:id', async (req: Request, res: Response) => {
  const response: ApiResponse = {
    success: true,
    data: {
      message: 'Get user endpoint - Coming in Phase 1',
      id: req.params.id,
    },
  };
  res.json(response);
});

export default router;