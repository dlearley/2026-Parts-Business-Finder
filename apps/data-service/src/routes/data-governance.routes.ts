import { Router, Request, Response } from 'express';
import { DataGovernanceService } from '../services/data-governance.service';
import { ClassificationService } from '../services/classification.service';
import {
  ClassificationLevel,
  DataCategory,
  RetentionPolicy
} from '../../../packages/types/src/data-governance';

export function createDataGovernanceRoutes(governanceService: DataGovernanceService): Router {
  const router = Router();
  const classificationService = new ClassificationService(governanceService);

  router.get('/assets', async (req: Request, res: Response) => {
    try {
      const filters = {
        classification_level: req.query.classification_level as ClassificationLevel,
        category: req.query.category as DataCategory,
        owner_id: req.query.owner_id as string
      };
      const assets = await governanceService.listAssets(filters);
      res.json(assets);
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });

  router.post('/assets', async (req: Request, res: Response) => {
    try {
      const asset = await governanceService.createAsset(req.body);
      res.status(201).json(asset);
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });

  router.get('/assets/:id', async (req: Request, res: Response) => {
    try {
      const asset = await governanceService.getAsset(req.params.id);
      if (!asset) {
        return res.status(404).json({ error: 'Asset not found' });
      }
      res.json(asset);
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });

  router.put('/assets/:id', async (req: Request, res: Response) => {
    try {
      const asset = await governanceService.updateAsset(req.params.id, req.body);
      if (!asset) {
        return res.status(404).json({ error: 'Asset not found' });
      }
      res.json(asset);
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });

  router.delete('/assets/:id', async (req: Request, res: Response) => {
    try {
      const userId = (req as any).user?.id || 'anonymous';
      const deleted = await governanceService.deleteAsset(req.params.id, userId);
      if (!deleted) {
        return res.status(404).json({ error: 'Asset not found' });
      }
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });

  router.post('/classify', async (req: Request, res: Response) => {
    try {
      const { asset_id, data, metadata } = req.body;
      const userId = (req as any).user?.id || 'system';
      const result = await governanceService.classifyData(asset_id, { data, metadata }, userId);
      res.json(result);
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });

  router.post('/classify/batch', async (req: Request, res: Response) => {
    try {
      const userId = (req as any).user?.id || 'system';
      const result = await classificationService.batchClassifyAssets(req.body, userId);
      res.json(result);
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });

  router.post('/classify/text', async (req: Request, res: Response) => {
    try {
      const { content } = req.body;
      const result = await classificationService.classifyTextContent(content);
      res.json(result);
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });

  router.post('/classify/table', async (req: Request, res: Response) => {
    try {
      const { table_name, columns } = req.body;
      const result = await classificationService.classifyDatabaseTable(table_name, columns);
      res.json(result);
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });

  router.get('/classifications', async (req: Request, res: Response) => {
    try {
      const classifications = await governanceService.getClassifications(req.query.asset_id as string);
      res.json(classifications);
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });

  router.post('/classifications/:id/review', async (req: Request, res: Response) => {
    try {
      const { approved } = req.body;
      const userId = (req as any).user?.id || 'anonymous';
      await governanceService.reviewClassification(req.params.id, approved, userId);
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });

  router.get('/policies/classification', async (_req: Request, res: Response) => {
    try {
      const governanceServiceTyped = governanceService as any;
      const rules = governanceServiceTyped.classificationService?.getRules?.() || [];
      res.json({ rules });
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });

  router.get('/policies/access', async (_req: Request, res: Response) => {
    try {
      const governanceServiceTyped = governanceService as any;
      const policies = governanceServiceTyped.accessPolicyService?.getPolicies?.() || [];
      res.json({ policies });
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });

  router.get('/policies/retention', async (_req: Request, res: Response) => {
    try {
      const policies = await governanceService.getRetentionPolicies();
      res.json({ policies });
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });

  router.post('/policies/retention', async (req: Request, res: Response) => {
    try {
      const policy = await governanceService.createRetentionPolicy(req.body);
      res.status(201).json(policy);
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });

  router.put('/policies/retention/:id', async (req: Request, res: Response) => {
    try {
      const existing = await (governanceService as any).getRetentionPolicies();
      const policy = existing.find((p: RetentionPolicy) => p.id === req.params.id);
      if (!policy) {
        return res.status(404).json({ error: 'Policy not found' });
      }
      const updated = { ...policy, ...req.body };
      res.json(updated);
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });

  router.post('/access/check', async (req: Request, res: Response) => {
    try {
      const { asset_id, user_roles, context } = req.body;
      const decision = await governanceService.checkAccess(asset_id, user_roles, context);
      res.json(decision);
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });

  router.get('/lineage/:assetId', async (req: Request, res: Response) => {
    try {
      const lineage = await governanceService.getLineage(req.params.assetId);
      res.json(lineage);
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });

  router.post('/lineage', async (req: Request, res: Response) => {
    try {
      const lineage = await governanceService.createLineage(req.body);
      res.status(201).json(lineage);
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });

  router.post('/legal-holds', async (req: Request, res: Response) => {
    try {
      const hold = await governanceService.createLegalHold(req.body);
      res.status(201).json(hold);
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });

  router.get('/legal-holds', async (_req: Request, res: Response) => {
    try {
      const holds = await governanceService.getLegalHolds();
      res.json(holds);
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });

  router.post('/legal-holds/:id/release', async (req: Request, res: Response) => {
    try {
      await governanceService.releaseLegalHold(req.params.id);
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });

  router.post('/retention/cleanup', async (_req: Request, res: Response) => {
    try {
      const result = await governanceService.runRetentionCleanup();
      res.json(result);
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });

  router.get('/audit-logs', async (req: Request, res: Response) => {
    try {
      const filters = {
        entity_type: req.query.entity_type as string,
        entity_id: req.query.entity_id as string,
        start_date: req.query.start_date ? new Date(req.query.start_date as string) : undefined,
        end_date: req.query.end_date ? new Date(req.query.end_date as string) : undefined,
        limit: req.query.limit ? parseInt(req.query.limit as string, 10) : undefined
      };
      const logs = await governanceService.getAuditLogs(filters);
      res.json(logs);
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });

  router.get('/reports/compliance', async (_req: Request, res: Response) => {
    try {
      const report = await governanceService.getComplianceReport();
      res.json(report);
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });

  return router;
}
