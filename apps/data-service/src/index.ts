import express, { Application } from 'express';
import { DataGovernanceService } from './services/data-governance.service';
import { createDataGovernanceRoutes } from './routes/data-governance.routes';

export function createDataGovernanceApp(connectionString: string): Application {
  const app = express();
  
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));

  const governanceService = new DataGovernanceService(connectionString);

  app.get('/health', (_req, res) => {
    res.json({ status: 'healthy', service: 'data-governance' });
  });

  app.use('/api/v1/data-governance', createDataGovernanceRoutes(governanceService));

  app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error('Unhandled error:', err);
    res.status(500).json({ error: 'Internal server error' });
  });

  return app;
}

export { DataGovernanceService } from './services/data-governance.service';
export { ClassificationService } from './services/classification.service';
export { createDataGovernanceRoutes } from './routes/data-governance.routes';
