import express, { Application } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { createDataGovernanceRoutesGateway } from './routes/data-governance';

export function createApp(config: { dataServiceUrl: string }): Application {
  const app = express();

  app.use(helmet());
  app.use(cors());
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));

  app.get('/health', (_req, res) => {
    res.json({ status: 'healthy', service: 'api-gateway' });
  });

  app.use('/api/v1/data-governance', createDataGovernanceRoutesGateway(config.dataServiceUrl));

  app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error('Unhandled error:', err);
    res.status(500).json({ error: 'Internal server error' });
  });

  return app;
}
