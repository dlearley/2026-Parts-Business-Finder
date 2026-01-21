import { Router, Request, Response, NextFunction } from 'express';
import { createDataGovernanceRoutes } from '@parts-finder/data-service';

export function createDataGovernanceRoutesGateway(dataServiceUrl: string): Router {
  const router = Router();

  router.all('*', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const targetUrl = `${dataServiceUrl}/api/v1/data-governance${req.path}`;
      const response = await fetch(targetUrl, {
        method: req.method,
        headers: {
          'Content-Type': 'application/json',
          ...req.headers as Record<string, string>
        },
        body: req.method !== 'GET' && req.method !== 'HEAD' ? JSON.stringify(req.body) : undefined
      });

      const data = await response.json();
      res.status(response.status).json(data);
    } catch (error) {
      next(error);
    }
  });

  return router;
}
