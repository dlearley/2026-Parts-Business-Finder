import { BaseCRMAdapter } from '../base-adapter';
import { CRMIntegration, SyncType, CRMSyncLog, Lead, Deal } from '../../types/analytics.types';

export class CRMUltraAdapter extends BaseCRMAdapter {
  private apiKey: string;
  private baseUrl: string;

  constructor(integration: CRMIntegration) {
    super(integration);
    this.apiKey = integration.config.apiKey || '';
    this.baseUrl = integration.config.baseUrl || 'https://api.crm-ultra.com/v1';

    this.client = this.createClient();
  }

  protected createClient() {
    return axios.create({
      baseURL: this.baseUrl,
      timeout: 30000,
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${this.apiKey}`,
      },
    });
  }

  async connect(config: Record<string, any>): Promise<boolean> {
    try {
      this.apiKey = config.apiKey;
      this.baseUrl = config.baseUrl || 'https://api.crm-ultra.com/v1';
      this.integration.config = config;

      const response = await this.client.get('/health');
      return response.status === 200;
    } catch (error) {
      console.error('Failed to connect to CRM-Ultra:', error);
      return false;
    }
  }

  async syncLeads(integrationId: string, syncType: SyncType): Promise<CRMSyncLog> {
    const syncLog = await this.createSyncLog(integrationId, syncType);

    try {
      let recordsProcessed = 0;
      let recordsCreated = 0;
      let recordsUpdated = 0;
      let recordsFailed = 0;
      const errorDetails: any[] = [];

      // Fetch leads from CRM-Ultra
      let url = '/leads';
      if (syncType === 'incremental') {
        const lastSync = await this.getLastSyncDate(integrationId);
        if (lastSync) {
          url += `?modified_after=${lastSync.toISOString()}`;
        }
      }

      let hasMore = true;
      let page = 1;

      while (hasMore) {
        const response = await this.client.get(`${url}&page=${page}&limit=100`);

        if (response.data && response.data.leads) {
          for (const leadData of response.data.leads) {
            try {
              const mappedData = this.mapFields(leadData, this.integration.field_mappings);

              const lead: Partial<Lead> = {
                crm_lead_id: leadData.id.toString(),
                crm_integration_id: integrationId,
                user_id: mappedData.user_id,
                source: mappedData.source || 'crm_ultra',
                status: mappedData.status,
                quality_score: mappedData.quality_score,
                value: mappedData.value,
                probability: mappedData.probability,
                properties: mappedData,
                created_at_crm: mappedData.created_at ? new Date(mappedData.created_at) : new Date(),
                updated_at_crm: mappedData.updated_at ? new Date(mappedData.updated_at) : new Date(),
              };

              const existing = await this.leadExists(lead.crm_lead_id!);
              await this.saveLead(lead);
              recordsProcessed++;

              if (existing) {
                recordsUpdated++;
              } else {
                recordsCreated++;
              }
            } catch (error) {
              recordsFailed++;
              errorDetails.push({
                lead_id: leadData.id,
                error: error instanceof Error ? error.message : 'Unknown error',
              });
            }
          }

          hasMore = response.data.hasMore || false;
          page++;
        } else {
          hasMore = false;
        }
      }

      await this.updateSyncLog(syncLog.log_id, {
        recordsProcessed,
        recordsCreated,
        recordsUpdated,
        recordsFailed,
        status: 'success',
        errorDetails,
      });

      return syncLog;
    } catch (error) {
      await this.updateSyncLog(syncLog.log_id, {
        status: 'failed',
        errorDetails: [
          {
            error: error instanceof Error ? error.message : 'Unknown error',
          },
        ],
      });

      throw error;
    }
  }

  async syncDeals(integrationId: string, syncType: SyncType): Promise<CRMSyncLog> {
    const syncLog = await this.createSyncLog(integrationId, syncType);

    try {
      let recordsProcessed = 0;
      let recordsCreated = 0;
      let recordsUpdated = 0;
      let recordsFailed = 0;
      const errorDetails: any[] = [];

      // Fetch deals from CRM-Ultra
      let url = '/deals';
      if (syncType === 'incremental') {
        const lastSync = await this.getLastSyncDate(integrationId);
        if (lastSync) {
          url += `?modified_after=${lastSync.toISOString()}`;
        }
      }

      let hasMore = true;
      let page = 1;

      while (hasMore) {
        const response = await this.client.get(`${url}&page=${page}&limit=100`);

        if (response.data && response.data.deals) {
          for (const dealData of response.data.deals) {
            try {
              const mappedData = this.mapFields(dealData, this.integration.field_mappings);

              const deal: Partial<Deal> = {
                crm_deal_id: dealData.id.toString(),
                crm_integration_id: integrationId,
                lead_id: mappedData.lead_id,
                user_id: mappedData.user_id,
                deal_name: mappedData.name,
                stage: mappedData.stage,
                value: mappedData.value,
                currency: mappedData.currency || 'USD',
                close_probability: mappedData.close_probability,
                expected_close_date: mappedData.expected_close_date
                  ? new Date(mappedData.expected_close_date)
                  : undefined,
                properties: mappedData,
                created_at_crm: mappedData.created_at ? new Date(mappedData.created_at) : new Date(),
                updated_at_crm: mappedData.updated_at ? new Date(mappedData.updated_at) : new Date(),
              };

              const existing = await this.dealExists(deal.crm_deal_id!);
              await this.saveDeal(deal);
              recordsProcessed++;

              if (existing) {
                recordsUpdated++;
              } else {
                recordsCreated++;
              }
            } catch (error) {
              recordsFailed++;
              errorDetails.push({
                deal_id: dealData.id,
                error: error instanceof Error ? error.message : 'Unknown error',
              });
            }
          }

          hasMore = response.data.hasMore || false;
          page++;
        } else {
          hasMore = false;
        }
      }

      await this.updateSyncLog(syncLog.log_id, {
        recordsProcessed,
        recordsCreated,
        recordsUpdated,
        recordsFailed,
        status: 'success',
        errorDetails,
      });

      return syncLog;
    } catch (error) {
      await this.updateSyncLog(syncLog.log_id, {
        status: 'failed',
        errorDetails: [
          {
            error: error instanceof Error ? error.message : 'Unknown error',
          },
        ],
      });

      throw error;
    }
  }

  async testConnection(): Promise<boolean> {
    try {
      const response = await this.client.get('/health');
      return response.status === 200;
    } catch (error) {
      console.error('CRM-Ultra connection test failed:', error);
      return false;
    }
  }

  private async leadExists(crmLeadId: string): Promise<boolean> {
    const result = await this.db?.query(
      'SELECT 1 FROM leads WHERE crm_integration_id = $1 AND crm_lead_id = $2',
      [this.integration.integration_id, crmLeadId]
    );
    return (result?.rowCount || 0) > 0;
  }

  private async dealExists(crmDealId: string): Promise<boolean> {
    const result = await this.db?.query(
      'SELECT 1 FROM deals WHERE crm_integration_id = $1 AND crm_deal_id = $2',
      [this.integration.integration_id, crmDealId]
    );
    return (result?.rowCount || 0) > 0;
  }

  private async getLastSyncDate(integrationId: string): Promise<Date | null> {
    const { db } = require('../../database/connection');
    const result = await db.query(
      'SELECT MAX(started_at) as last_sync FROM crm_sync_logs WHERE integration_id = $1 AND status = $2',
      [integrationId, 'success']
    );
    return result.rows[0]?.last_sync ? new Date(result.rows[0].last_sync) : null;
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private get db(): any {
    const { db } = require('../../database/connection');
    return db;
  }
}
