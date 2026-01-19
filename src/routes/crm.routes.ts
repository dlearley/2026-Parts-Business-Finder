import { Router, Response } from 'express';
import { crmIntegrationService } from '../services/crm-integration.service';
import { CreateCRMIntegrationRequest } from '../types/analytics.types';
import { RequestWithUser } from '../middleware/auth.middleware';
import { Logger } from '../utils/logger';

const router = Router();

/**
 * List CRM integrations
 */
router.get('/crm', async (req: RequestWithUser, res: Response) => {
  try {
    const { crm_type, organization_id } = req.query;

    const integrations = await crmIntegrationService.listIntegrations(
      organization_id as string,
      crm_type as any
    );

    res.json({
      success: true,
      data: integrations,
    });
  } catch (error) {
    Logger.error('Error listing CRM integrations', { error });
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * Create CRM integration
 */
router.post('/crm/connect', async (req: RequestWithUser, res: Response) => {
  try {
    const integrationData: CreateCRMIntegrationRequest = req.body;

    const integration = await crmIntegrationService.createIntegration(
      req.user!.user_id,
      integrationData
    );

    res.status(201).json({
      success: true,
      data: integration,
      message: 'CRM integration created successfully',
    });
  } catch (error) {
    Logger.error('Error creating CRM integration', { error });
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * Get CRM integration by ID
 */
router.get('/crm/:integrationId', async (req: RequestWithUser, res: Response) => {
  try {
    const { integrationId } = req.params;

    const integration = await crmIntegrationService.getIntegration(integrationId);

    if (!integration) {
      return res.status(404).json({
        success: false,
        error: 'CRM integration not found',
      });
    }

    res.json({
      success: true,
      data: integration,
    });
  } catch (error) {
    Logger.error('Error fetching CRM integration', { error });
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * Update CRM integration
 */
router.put('/crm/:integrationId', async (req: RequestWithUser, res: Response) => {
  try {
    const { integrationId } = req.params;
    const updates = req.body;

    const integration = await crmIntegrationService.updateIntegration(
      integrationId,
      updates
    );

    res.json({
      success: true,
      data: integration,
      message: 'CRM integration updated successfully',
    });
  } catch (error) {
    Logger.error('Error updating CRM integration', { error });
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * Delete CRM integration
 */
router.delete('/crm/:integrationId', async (req: RequestWithUser, res: Response) => {
  try {
    const { integrationId } = req.params;

    await crmIntegrationService.deleteIntegration(integrationId);

    res.json({
      success: true,
      message: 'CRM integration deleted successfully',
    });
  } catch (error) {
    Logger.error('Error deleting CRM integration', { error });
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * Test CRM integration connection
 */
router.post('/crm/:integrationId/test', async (req: RequestWithUser, res: Response) => {
  try {
    const { integrationId } = req.params;

    const result = await crmIntegrationService.testConnection(integrationId);

    res.json({
      success: true,
      data: result,
    });
  } catch (error) {
    Logger.error('Error testing CRM connection', { error });
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * Trigger manual CRM sync
 */
router.post('/crm/:integrationId/sync', async (req: RequestWithUser, res: Response) => {
  try {
    const { integrationId } = req.params;
    const { sync_type = 'manual' } = req.body;

    const syncLog = await crmIntegrationService.triggerSync(
      integrationId,
      sync_type as any
    );

    res.json({
      success: true,
      data: syncLog,
      message: 'CRM sync started',
    });
  } catch (error) {
    Logger.error('Error triggering CRM sync', { error });
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * Get CRM sync logs
 */
router.get('/crm/:integrationId/sync-logs', async (req: RequestWithUser, res: Response) => {
  try {
    const { integrationId } = req.params;
    const { limit = '50', offset = '0' } = req.query;

    const logs = await crmIntegrationService.getSyncLogs(
      integrationId,
      parseInt(limit as string),
      parseInt(offset as string)
    );

    res.json({
      success: true,
      data: logs,
    });
  } catch (error) {
    Logger.error('Error fetching CRM sync logs', { error });
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * Get CRM sync statistics
 */
router.get('/crm/:integrationId/statistics', async (req: RequestWithUser, res: Response) => {
  try {
    const { integrationId } = req.params;

    const statistics = await crmIntegrationService.getSyncStatistics(integrationId);

    res.json({
      success: true,
      data: statistics,
    });
  } catch (error) {
    Logger.error('Error fetching CRM statistics', { error });
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * Get available field mappings for CRM type
 */
router.get('/crm/field-mappings/:crmType', async (req: RequestWithUser, res: Response) => {
  try {
    const { crmType } = req.params;

    const mappings = crmIntegrationService.getFieldMappings(crmType as any);

    res.json({
      success: true,
      data: mappings,
    });
  } catch (error) {
    Logger.error('Error fetching field mappings', { error });
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

export default router;
