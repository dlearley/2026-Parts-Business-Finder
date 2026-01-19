import { db } from '../database/connection';
import { Logger } from '../utils/logger';
import { cron } from 'node-cron';
import { v4 as uuidv4 } from 'uuid';
import {
  CRMIntegration,
  CRMSyncLog,
  CreateCRMIntegrationRequest,
  SyncSettings,
  CRMType,
  SyncType,
} from '../types/analytics.types';
import { CRMAdapterFactory } from './crm/base-adapter';

export class CRMIntegrationService {
  private syncJobs: Map<string, any> = new Map();

  /**
   * Create a new CRM integration
   */
  async createIntegration(
    userId: string,
    integrationData: CreateCRMIntegrationRequest
  ): Promise<CRMIntegration> {
    const integration: CRMIntegration = {
      integration_id: uuidv4(),
      organization_id: integrationData.organization_id,
      crm_type: integrationData.crm_type,
      name: integrationData.name,
      config: integrationData.config,
      field_mappings: integrationData.field_mappings || {},
      sync_settings: integrationData.sync_settings || this.getDefaultSyncSettings(),
      status: 'active',
      last_sync_at: null,
      last_sync_status: null,
      error_message: null,
      created_at: new Date(),
      updated_at: new Date(),
    };

    // Test connection before saving
    const adapter = CRMAdapterFactory.createAdapter(integration);
    const connected = await adapter.connect(integration.config);

    if (!connected) {
      throw new Error('Failed to connect to CRM');
    }

    const result = await db.query(
      `INSERT INTO crm_integrations (
        integration_id, organization_id, crm_type, name, config,
        field_mappings, sync_settings, status
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      RETURNING *`,
      [
        integration.integration_id,
        integration.organization_id,
        integration.crm_type,
        integration.name,
        JSON.stringify(integration.config),
        JSON.stringify(integration.field_mappings),
        JSON.stringify(integration.sync_settings),
        integration.status,
      ]
    );

    Logger.info('CRM integration created', {
      integrationId: integration.integration_id,
      crmType: integration.crm_type,
      userId,
    });

    // Start auto-sync if enabled
    if (integration.sync_settings.auto_sync) {
      this.startAutoSync(integration.integration_id, integration.sync_settings);
    }

    return result.rows[0];
  }

  /**
   * Get integration by ID
   */
  async getIntegration(integrationId: string): Promise<CRMIntegration | null> {
    const result = await db.query<CRMIntegration>(
      'SELECT * FROM crm_integrations WHERE integration_id = $1',
      [integrationId]
    );

    if (result.rows.length === 0) {
      return null;
    }

    return result.rows[0];
  }

  /**
   * List integrations for an organization
   */
  async listIntegrations(
    organizationId: string,
    crmType?: CRMType
  ): Promise<CRMIntegration[]> {
    let sql = 'SELECT * FROM crm_integrations WHERE organization_id = $1';
    const params: any[] = [organizationId];

    if (crmType) {
      sql += ' AND crm_type = $2';
      params.push(crmType);
    }

    sql += ' ORDER BY created_at DESC';

    const result = await db.query<CRMIntegration>(sql, params);
    return result.rows;
  }

  /**
   * Update integration
   */
  async updateIntegration(
    integrationId: string,
    updates: Partial<{
      name: string;
      config: Record<string, any>;
      field_mappings: Record<string, string>;
      sync_settings: SyncSettings;
      status: string;
    }>
  ): Promise<CRMIntegration> {
    const integration = await this.getIntegration(integrationId);
    if (!integration) {
      throw new Error('Integration not found');
    }

    const updatesArray: string[] = [];
    const params: any[] = [];
    let paramIndex = 2;

    if (updates.name) {
      updatesArray.push(`name = $${paramIndex}`);
      params.push(updates.name);
      paramIndex++;
    }
    if (updates.config) {
      updatesArray.push(`config = $${paramIndex}`);
      params.push(JSON.stringify(updates.config));
      paramIndex++;
    }
    if (updates.field_mappings) {
      updatesArray.push(`field_mappings = $${paramIndex}`);
      params.push(JSON.stringify(updates.field_mappings));
      paramIndex++;
    }
    if (updates.sync_settings) {
      updatesArray.push(`sync_settings = $${paramIndex}`);
      params.push(JSON.stringify(updates.sync_settings));
      paramIndex++;

      // Update auto-sync
      if (updates.sync_settings.auto_sync && !this.syncJobs.has(integrationId)) {
        this.startAutoSync(integrationId, updates.sync_settings);
      } else if (!updates.sync_settings.auto_sync && this.syncJobs.has(integrationId)) {
        this.stopAutoSync(integrationId);
      }
    }
    if (updates.status) {
      updatesArray.push(`status = $${paramIndex}`);
      params.push(updates.status);
      paramIndex++;
    }

    updatesArray.push(`updated_at = NOW()`, `error_message = NULL`);

    const sql = `
      UPDATE crm_integrations
      SET ${updatesArray.join(', ')}
      WHERE integration_id = $1
      RETURNING *
    `;

    params.unshift(integrationId);

    const result = await db.query<CRMIntegration>(sql, params);

    Logger.info('CRM integration updated', { integrationId });
    return result.rows[0];
  }

  /**
   * Delete integration
   */
  async deleteIntegration(integrationId: string): Promise<void> {
    // Stop auto-sync if running
    this.stopAutoSync(integrationId);

    await db.query('DELETE FROM crm_integrations WHERE integration_id = $1', [integrationId]);

    Logger.info('CRM integration deleted', { integrationId });
  }

  /**
   * Test integration connection
   */
  async testConnection(integrationId: string): Promise<{ success: boolean; message?: string }> {
    const integration = await this.getIntegration(integrationId);
    if (!integration) {
      throw new Error('Integration not found');
    }

    try {
      const adapter = CRMAdapterFactory.createAdapter(integration);
      const connected = await adapter.testConnection();

      if (connected) {
        await this.updateIntegration(integrationId, { status: 'active' });
        return { success: true };
      } else {
        await this.updateIntegration(integrationId, { status: 'error' });
        return { success: false, message: 'Connection test failed' };
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      await this.updateIntegration(integrationId, { status: 'error' });
      return { success: false, message };
    }
  }

  /**
   * Trigger manual sync
   */
  async triggerSync(
    integrationId: string,
    syncType: SyncType = 'manual'
  ): Promise<CRMSyncLog> {
    const integration = await this.getIntegration(integrationId);
    if (!integration) {
      throw new Error('Integration not found');
    }

    if (integration.status !== 'active') {
      throw new Error('Integration is not active');
    }

    try {
      await this.updateIntegration(integrationId, {
        status: 'active',
        last_sync_status: 'running',
      });

      const adapter = CRMAdapterFactory.createAdapter(integration);

      // Sync leads and deals in parallel
      const [leadsLog, dealsLog] = await Promise.all([
        adapter.syncLeads(integrationId, syncType),
        adapter.syncDeals(integrationId, syncType),
      ]);

      await this.updateIntegration(integrationId, {
        status: 'active',
        last_sync_at: new Date(),
        last_sync_status: 'success',
      });

      Logger.info('CRM sync completed', {
        integrationId,
        syncType,
        leadsCreated: leadsLog.records_created,
        dealsCreated: dealsLog.records_created,
      });

      return leadsLog; // Return leads log as primary
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';

      await this.updateIntegration(integrationId, {
        status: 'error',
        last_sync_status: 'failed',
      });

      throw error;
    }
  }

  /**
   * Get sync logs for integration
   */
  async getSyncLogs(
    integrationId: string,
    limit: number = 50,
    offset: number = 0
  ): Promise<CRMSyncLog[]> {
    const result = await db.query<CRMSyncLog>(
      `SELECT * FROM crm_sync_logs
       WHERE integration_id = $1
       ORDER BY started_at DESC
       LIMIT $2 OFFSET $3`,
      [integrationId, limit, offset]
    );

    return result.rows;
  }

  /**
   * Get sync statistics for integration
   */
  async getSyncStatistics(integrationId: string): Promise<{
    totalSyncs: number;
    successfulSyncs: number;
    failedSyncs: number;
    lastSyncAt?: Date;
    totalRecordsProcessed: number;
  }> {
    const result = await db.query(
      `SELECT 
         COUNT(*) as total_syncs,
         SUM(CASE WHEN status = 'success' THEN 1 ELSE 0 END) as successful_syncs,
         SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END) as failed_syncs,
         MAX(started_at) as last_sync_at,
         SUM(records_processed) as total_records_processed
       FROM crm_sync_logs
       WHERE integration_id = $1`,
      [integrationId]
    );

    const row = result.rows[0];
    return {
      totalSyncs: parseInt(row.total_syncs),
      successfulSyncs: parseInt(row.successful_syncs),
      failedSyncs: parseInt(row.failed_syncs),
      lastSyncAt: row.last_sync_at ? new Date(row.last_sync_at) : undefined,
      totalRecordsProcessed: parseInt(row.total_records_processed) || 0,
    };
  }

  /**
   * Get available field mappings for CRM type
   */
  getFieldMappings(crmType: CRMType): Record<string, string[]> {
    const mappings: Record<CRMType, Record<string, string[]>> = {
      crm_ultra: {
        lead: ['id', 'user_id', 'source', 'status', 'quality_score', 'value', 'probability', 'created_at', 'updated_at'],
        deal: ['id', 'lead_id', 'user_id', 'name', 'stage', 'value', 'currency', 'close_probability', 'expected_close_date'],
      },
      salesforce: {
        lead: ['Id', 'FirstName', 'LastName', 'Email', 'Company', 'Status', 'LeadScore', 'AnnualRevenue', 'OwnerId'],
        deal: ['Id', 'Name', 'StageName', 'Amount', 'CurrencyIsoCode', 'Probability', 'CloseDate', 'OwnerId'],
      },
      hubspot: {
        lead: ['email', 'firstname', 'lastname', 'company', 'lifecyclestage', 'hs_lead_score'],
        deal: ['dealname', 'dealstage', 'amount', 'closedate', 'probability'],
      },
      pipedrive: {
        lead: ['title', 'status', 'score', 'value', 'probability', 'owner_id'],
        deal: ['title', 'stage_id', 'value', 'currency', 'expected_close_date', 'user_id'],
      },
      monday: {
        lead: ['status', 'value', 'probability', 'created_date'],
        deal: ['stage', 'value', 'currency', 'probability', 'close_date'],
      },
      custom: {
        lead: [],
        deal: [],
      },
    };

    return mappings[crmType] || { lead: [], deal: [] };
  }

  /**
   * Start auto-sync for integration
   */
  private startAutoSync(integrationId: string, syncSettings: SyncSettings): void {
    if (this.syncJobs.has(integrationId)) {
      return;
    }

    const intervalMinutes = syncSettings.sync_interval_minutes || 60;
    const cronExpression = `*/${intervalMinutes} * * * *`; // Every X minutes

    const job = cron.schedule(cronExpression, async () => {
      try {
        await this.triggerSync(integrationId, 'incremental');
      } catch (error) {
        Logger.error('Auto-sync failed', { integrationId, error });
      }
    });

    this.syncJobs.set(integrationId, job);

    Logger.info('Auto-sync started', { integrationId, intervalMinutes });
  }

  /**
   * Stop auto-sync for integration
   */
  private stopAutoSync(integrationId: string): void {
    const job = this.syncJobs.get(integrationId);
    if (job) {
      job.stop();
      this.syncJobs.delete(integrationId);
      Logger.info('Auto-sync stopped', { integrationId });
    }
  }

  /**
   * Get default sync settings
   */
  private getDefaultSyncSettings(): SyncSettings {
    return {
      sync_interval_minutes: 60,
      auto_sync: false,
      conflict_resolution: 'server_wins',
      entities: ['leads', 'deals'],
      fields: ['*'],
    };
  }
}

export const crmIntegrationService = new CRMIntegrationService();
