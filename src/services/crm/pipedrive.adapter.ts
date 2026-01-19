import { BaseCRMAdapter } from '../base-adapter';
import { CRMIntegration, SyncType, CRMSyncLog } from '../../types/analytics.types';
import axios from 'axios';

export class PipedriveAdapter extends BaseCRMAdapter {
  private apiToken: string;
  private companyDomain: string;

  constructor(integration: CRMIntegration) {
    super(integration);
    this.apiToken = integration.config.apiToken || '';
    this.companyDomain = integration.config.companyDomain || '';
    this.client = this.createClient();
  }

  protected createClient() {
    return axios.create({
      baseURL: `https://${this.companyDomain}.pipedrive.com/v1`,
      timeout: 30000,
      headers: {
        'Content-Type': 'application/json',
      },
      params: {
        api_token: this.apiToken,
      },
    });
  }

  async connect(config: Record<string, any>): Promise<boolean> {
    try {
      this.apiToken = config.apiToken;
      this.companyDomain = config.companyDomain;
      this.integration.config = config;
      const response = await this.client.get('/users');
      return response.status === 200;
    } catch (error) {
      console.error('Failed to connect to Pipedrive:', error);
      return false;
    }
  }

  async syncLeads(integrationId: string, syncType: SyncType): Promise<CRMSyncLog> {
    const syncLog = await this.createSyncLog(integrationId, syncType);

    try {
      const response = await this.client.get('/leads', { params: { limit: 100 } });

      let recordsProcessed = 0;
      let recordsCreated = 0;
      let recordsUpdated = 0;
      let recordsFailed = 0;

      if (response.data && response.data.data) {
        for (const leadData of response.data.data) {
          try {
            const lead = {
              crm_lead_id: leadData.id.toString(),
              crm_integration_id: integrationId,
              user_id: leadData.owner_id?.id?.toString(),
              source: 'pipedrive',
              status: leadData.status,
              quality_score: leadData.score ? parseFloat(leadData.score) : null,
              value: leadData.value?.amount,
              probability: leadData.probability,
              properties: leadData,
              created_at_crm: new Date(leadData.add_time),
              updated_at_crm: new Date(leadData.update_time),
            };

            await this.saveLead(lead);
            recordsProcessed++;
            recordsCreated++;

          } catch (error) {
            recordsFailed++;
          }
        }
      }

      await this.updateSyncLog(syncLog.log_id, {
        recordsProcessed,
        recordsCreated,
        recordsUpdated,
        recordsFailed,
        status: 'success',
      });

      return syncLog;
    } catch (error) {
      await this.updateSyncLog(syncLog.log_id, { status: 'failed' });
      throw error;
    }
  }

  async syncDeals(integrationId: string, syncType: SyncType): Promise<CRMSyncLog> {
    const syncLog = await this.createSyncLog(integrationId, syncType);

    try {
      const response = await this.client.get('/deals', { params: { limit: 100 } });

      let recordsProcessed = 0;
      let recordsCreated = 0;
      let recordsUpdated = 0;
      let recordsFailed = 0;

      if (response.data && response.data.data) {
        for (const dealData of response.data.data) {
          try {
            const deal = {
              crm_deal_id: dealData.id.toString(),
              crm_integration_id: integrationId,
              user_id: dealData.user_id?.id?.toString(),
              deal_name: dealData.title,
              stage: dealData.stage_id.toString(),
              value: dealData.value,
              currency: dealData.currency || 'USD',
              close_probability: dealData.stage_change_probability,
              expected_close_date: dealData.expected_close_date ? new Date(dealData.expected_close_date) : null,
              properties: dealData,
              created_at_crm: new Date(dealData.add_time),
              updated_at_crm: new Date(dealData.update_time),
            };

            await this.saveDeal(deal);
            recordsProcessed++;
            recordsCreated++;

          } catch (error) {
            recordsFailed++;
          }
        }
      }

      await this.updateSyncLog(syncLog.log_id, {
        recordsProcessed,
        recordsCreated,
        recordsUpdated,
        recordsFailed,
        status: 'success',
      });

      return syncLog;
    } catch (error) {
      await this.updateSyncLog(syncLog.log_id, { status: 'failed' });
      throw error;
    }
  }
}
