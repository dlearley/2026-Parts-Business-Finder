import { Router, Request, Response } from 'express';

// Import route modules (will be created in next phases)
import businessRoutes from './business';
import partRoutes from './parts';
import userRoutes from './users';
import organizationRoutes from './organizations';

const router = Router();

// Health check for API v1
router.get('/health', (req: Request, res: Response) => {
  res.json({
    success: true,
    data: {
      version: '1.0.0',
      status: 'operational',
      timestamp: new Date().toISOString(),
    },
  });
});

// Mount sub-routes
router.use('/businesses', businessRoutes);
router.use('/parts', partRoutes);
router.use('/users', userRoutes);
router.use('/organizations', organizationRoutes);

export default router;