import { db } from '../database/connection';
import { Logger } from '../utils/logger';
import axios, { AxiosInstance } from 'axios';
import {
  CRMIntegration,
  CRMSyncLog,
  Lead,
  Deal,
  SyncSettings,
  CRMType,
  SyncType,
  SyncStatusType,
} from '../types/analytics.types';
import { v4 as uuidv4 } from 'uuid';

export interface CRMAdapter {
  connect(config: Record<string, any>): Promise<boolean>;
  disconnect(): Promise<void>;
  syncLeads(integrationId: string, syncType: SyncType): Promise<CRMSyncLog>;
  syncDeals(integrationId: string, syncType: SyncType): Promise<CRMSyncLog>;
  testConnection(): Promise<boolean>;
}

export abstract class BaseCRMAdapter implements CRMAdapter {
  protected integration: CRMIntegration;
  protected client: AxiosInstance;

  constructor(integration: CRMIntegration) {
    this.integration = integration;
    this.client = this.createClient();
  }

  abstract connect(config: Record<string, any>): Promise<boolean>;
  abstract syncLeads(integrationId: string, syncType: SyncType): Promise<CRMSyncLog>;
  abstract syncDeals(integrationId: string, syncType: SyncType): Promise<CRMSyncLog>;

  protected createClient(): AxiosInstance {
    return axios.create({
      timeout: 30000,
      headers: {
        'Content-Type': 'application/json',
      },
    });
  }

  async disconnect(): Promise<void> {
    // Default implementation
    await db.query(
      "UPDATE crm_integrations SET status = 'inactive' WHERE integration_id = $1",
      [this.integration.integration_id]
    );
  }

  async testConnection(): Promise<boolean> {
    try {
      // Default ping endpoint
      await this.client.get('/');
      return true;
    } catch (error) {
      Logger.error('CRM connection test failed', { error, integrationId: this.integration.integration_id });
      return false;
    }
  }

  protected async createSyncLog(
    integrationId: string,
    syncType: SyncType,
    recordsProcessed: number = 0,
    recordsCreated: number = 0,
    recordsUpdated: number = 0,
    recordsFailed: number = 0,
    status: SyncStatusType = 'running',
    errorDetails: any[] = []
  ): Promise<CRMSyncLog> {
    const result = await db.query(
      `INSERT INTO crm_sync_logs (
        log_id, integration_id, sync_type, records_processed,
        records_created, records_updated, records_failed, status,
        started_at, error_details
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW(), $9)
      RETURNING *`,
      [
        uuidv4(),
        integrationId,
        syncType,
        recordsProcessed,
        recordsCreated,
        recordsUpdated,
        recordsFailed,
        status,
        JSON.stringify(errorDetails),
      ]
    );

    return result.rows[0];
  }

  protected async updateSyncLog(
    logId: string,
    updates: {
      recordsProcessed?: number;
      recordsCreated?: number;
      recordsUpdated?: number;
      recordsFailed?: number;
      status?: SyncStatusType;
      errorDetails?: any[];
    }
  ): Promise<void> {
    const updatesArray: string[] = [];
    const params: any[] = [];
    let paramIndex = 2;

    if (updates.recordsProcessed !== undefined) {
      updatesArray.push(`records_processed = $${paramIndex}`);
      params.push(updates.recordsProcessed);
      paramIndex++;
    }
    if (updates.recordsCreated !== undefined) {
      updatesArray.push(`records_created = $${paramIndex}`);
      params.push(updates.recordsCreated);
      paramIndex++;
    }
    if (updates.recordsUpdated !== undefined) {
      updatesArray.push(`records_updated = $${paramIndex}`);
      params.push(updates.recordsUpdated);
      paramIndex++;
    }
    if (updates.recordsFailed !== undefined) {
      updatesArray.push(`records_failed = $${paramIndex}`);
      params.push(updates.recordsFailed);
      paramIndex++;
    }
    if (updates.status) {
      updatesArray.push(`status = $${paramIndex}`);
      params.push(updates.status);
      paramIndex++;
    }
    if (updates.errorDetails) {
      updatesArray.push(`error_details = $${paramIndex}`);
      params.push(JSON.stringify(updates.errorDetails));
      paramIndex++;
    }

    updatesArray.push('completed_at = NOW()');

    const sql = `
      UPDATE crm_sync_logs
      SET ${updatesArray.join(', ')}
      WHERE log_id = $1
    `;

    params.unshift(logId);

    await db.query(sql, params);
  }

  protected async saveLead(lead: Partial<Lead>): Promise<void> {
    const existing = await db.query<Lead>(
      'SELECT * FROM leads WHERE crm_integration_id = $1 AND crm_lead_id = $2',
      [this.integration.integration_id, lead.crm_lead_id]
    );

    if (existing.rows.length > 0) {
      // Update existing lead
      await db.query(
        `UPDATE leads 
         SET status = $1, quality_score = $2, value = $3, probability = $4,
             properties = $5, updated_at_crm = $6, last_seen_at = NOW()
         WHERE lead_id = $7`,
        [
          lead.status,
          lead.quality_score,
          lead.value,
          lead.probability,
          JSON.stringify(lead.properties || {}),
          lead.updated_at_crm,
          existing.rows[0].lead_id,
        ]
      );
    } else {
      // Create new lead
      await db.query(
        `INSERT INTO leads (
          lead_id, crm_lead_id, crm_integration_id, user_id, source, status,
          quality_score, value, probability, properties, created_at_crm,
          updated_at_crm, first_seen_at, last_seen_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, NOW(), NOW())`,
        [
          uuidv4(),
          lead.crm_lead_id,
          this.integration.integration_id,
          lead.user_id,
          lead.source,
          lead.status,
          lead.quality_score,
          lead.value,
          lead.probability,
          JSON.stringify(lead.properties || {}),
          lead.created_at_crm,
          lead.updated_at_crm,
        ]
      );
    }
  }

  protected async saveDeal(deal: Partial<Deal>): Promise<void> {
    const existing = await db.query<Deal>(
      'SELECT * FROM deals WHERE crm_integration_id = $1 AND crm_deal_id = $2',
      [this.integration.integration_id, deal.crm_deal_id]
    );

    if (existing.rows.length > 0) {
      // Update existing deal
      await db.query(
        `UPDATE deals 
         SET deal_name = $1, stage = $2, value = $3, currency = $4,
             close_probability = $5, expected_close_date = $6, properties = $7,
             updated_at_crm = $8, updated_at = NOW()
         WHERE deal_id = $9`,
        [
          deal.deal_name,
          deal.stage,
          deal.value,
          deal.currency,
          deal.close_probability,
          deal.expected_close_date,
          JSON.stringify(deal.properties || {}),
          deal.updated_at_crm,
          existing.rows[0].deal_id,
        ]
      );
    } else {
      // Create new deal
      await db.query(
        `INSERT INTO deals (
          deal_id, crm_deal_id, crm_integration_id, lead_id, user_id, deal_name,
          stage, value, currency, close_probability, expected_close_date,
          properties, created_at_crm, updated_at_crm, created_at, updated_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, NOW(), NOW())`,
        [
          uuidv4(),
          deal.crm_deal_id,
          this.integration.integration_id,
          deal.lead_id,
          deal.user_id,
          deal.deal_name,
          deal.stage,
          deal.value,
          deal.currency,
          deal.close_probability,
          deal.expected_close_date,
          JSON.stringify(deal.properties || {}),
          deal.created_at_crm,
          deal.updated_at_crm,
        ]
      );
    }
  }

  protected mapField(field: string, fieldMappings: Record<string, string>): string {
    return fieldMappings[field] || field;
  }

  protected mapFields(data: Record<string, any>, fieldMappings: Record<string, string>): Record<string, any> {
    const mapped: Record<string, any> = {};
    for (const [key, value] of Object.entries(data)) {
      mapped[this.mapField(key, fieldMappings)] = value;
    }
    return mapped;
  }
}

export class CRMAdapterFactory {
  static createAdapter(integration: CRMIntegration): CRMAdapter {
    switch (integration.crm_type) {
      case 'crm_ultra':
        return new CRMUltraAdapter(integration);
      case 'salesforce':
        return new SalesforceAdapter(integration);
      case 'hubspot':
        return new HubSpotAdapter(integration);
      case 'pipedrive':
        return new PipedriveAdapter(integration);
      case 'monday':
        return new MondayAdapter(integration);
      default:
        throw new Error(`Unsupported CRM type: ${integration.crm_type}`);
    }
  }
}

// Import specific CRM adapters
import { CRMUltraAdapter } from './crm/crm-ultra.adapter';
import { SalesforceAdapter } from './crm/salesforce.adapter';
import { HubSpotAdapter } from './crm/hubspot.adapter';
import { PipedriveAdapter } from './crm/pipedrive.adapter';
import { MondayAdapter } from './crm/monday.adapter';
