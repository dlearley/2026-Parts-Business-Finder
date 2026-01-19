import { BaseCRMAdapter } from '../base-adapter';
import { CRMIntegration, SyncType, CRMSyncLog } from '../../types/analytics.types';
import axios from 'axios';

export class HubSpotAdapter extends BaseCRMAdapter {
  private apiKey: string;

  constructor(integration: CRMIntegration) {
    super(integration);
    this.apiKey = integration.config.apiKey || '';
    this.client = this.createClient();
  }

  protected createClient() {
    return axios.create({
      baseURL: 'https://api.hubapi.com/crm/v3',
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
      this.integration.config = config;
      const response = await this.client.get('/objects/contacts?limit=1');
      return response.status === 200;
    } catch (error) {
      console.error('Failed to connect to HubSpot:', error);
      return false;
    }
  }

  async syncLeads(integrationId: string, syncType: SyncType): Promise<CRMSyncLog> {
    const syncLog = await this.createSyncLog(integrationId, syncType);

    try {
      // HubSpot uses Contacts for leads
      const response = await this.client.get(
        '/objects/contacts?limit=100&properties=email,firstname,lastname,company,lifecyclestage,hs_lead_score'
      );

      let recordsProcessed = 0;
      let recordsCreated = 0;
      let recordsUpdated = 0;
      let recordsFailed = 0;

      if (response.data && response.data.results) {
        for (const contactData of response.data.results) {
          try {
            const properties = contactData.properties;
            
            const lead = {
              crm_lead_id: contactData.id,
              crm_integration_id: integrationId,
              user_id: null,
              source: 'hubspot',
              status: properties.lifecyclestage,
              quality_score: properties.hs_lead_score ? parseInt(properties.hs_lead_score) : null,
              value: null,
              probability: null,
              properties: properties,
              created_at_crm: new Date(contactData.createdAt),
              updated_at_crm: new Date(contactData.updatedAt),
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
      const response = await this.client.get(
        '/objects/deals?limit=100&properties=dealname,dealstage,amount,closedate,probability'
      );

      let recordsProcessed = 0;
      let recordsCreated = 0;
      let recordsUpdated = 0;
      let recordsFailed = 0;

      if (response.data && response.data.results) {
        for (const dealData of response.data.results) {
          try {
            const properties = dealData.properties;

            const deal = {
              crm_deal_id: dealData.id,
              crm_integration_id: integrationId,
              user_id: null,
              deal_name: properties.dealname,
              stage: properties.dealstage,
              value: properties.amount ? parseFloat(properties.amount) : null,
              currency: 'USD',
              close_probability: properties.probability ? parseFloat(properties.probability) : null,
              expected_close_date: properties.closedate ? new Date(properties.closedate) : null,
              properties: properties,
              created_at_crm: new Date(dealData.createdAt),
              updated_at_crm: new Date(dealData.updatedAt),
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
