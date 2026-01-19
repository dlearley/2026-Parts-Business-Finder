import { BaseCRMAdapter } from '../base-adapter';
import { CRMIntegration, SyncType, CRMSyncLog } from '../../types/analytics.types';
import axios from 'axios';

export class SalesforceAdapter extends BaseCRMAdapter {
  private accessToken: string;
  private instanceUrl: string;

  constructor(integration: CRMIntegration) {
    super(integration);
    this.accessToken = integration.config.accessToken || '';
    this.instanceUrl = integration.config.instanceUrl || '';

    this.client = this.createClient();
  }

  protected createClient() {
    return axios.create({
      baseURL: this.instanceUrl,
      timeout: 30000,
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${this.accessToken}`,
      },
    });
  }

  async connect(config: Record<string, any>): Promise<boolean> {
    try {
      // OAuth flow would typically happen here
      this.accessToken = config.accessToken;
      this.instanceUrl = config.instanceUrl;
      this.integration.config = config;

      const response = await this.client.get('/services/data/v56.0/sobjects');
      return response.status === 200;
    } catch (error) {
      console.error('Failed to connect to Salesforce:', error);
      return false;
    }
  }

  async syncLeads(integrationId: string, syncType: SyncType): Promise<CRMSyncLog> {
    const syncLog = await this.createSyncLog(integrationId, syncType);

    try {
      const query = `SELECT Id, FirstName, LastName, Email, Company, Status, LeadScore, AnnualRevenue, 
                      OwnerId, CreatedDate, LastModifiedDate, ConvertedAccountId 
                      FROM Lead`;
      
      // Add filter for incremental sync
      const soqlQuery = syncType === 'incremental' 
        ? `${query} WHERE LastModifiedDate > ${this.getLastSyncDate(integrationId)}`
        : query;

      const response = await this.client.get(
        `/services/data/v56.0/query?q=${encodeURIComponent(soqlQuery)}`
      );

      let recordsProcessed = 0;
      let recordsCreated = 0;
      let recordsUpdated = 0;
      let recordsFailed = 0;

      if (response.data && response.data.records) {
        for (const leadData of response.data.records) {
          try {
            const mappedData = this.mapFields(leadData, this.integration.field_mappings);
            
            const lead = {
              crm_lead_id: leadData.Id,
              crm_integration_id: integrationId,
              user_id: mappedData.OwnerId,
              source: 'salesforce',
              status: mappedData.Status,
              quality_score: mappedData.LeadScore,
              value: mappedData.AnnualRevenue,
              probability: null,
              properties: mappedData,
              created_at_crm: new Date(leadData.CreatedDate),
              updated_at_crm: new Date(leadData.LastModifiedDate),
            };

            await this.saveLead(lead);
            recordsProcessed++;
            recordsCreated++; // Assuming all are new for simplicity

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
      const query = `SELECT Id, Name, StageName, Amount, CurrencyIsoCode, Probability, 
                      CloseDate, OwnerId, CreatedDate, LastModifiedDate, AccountId 
                      FROM Opportunity`;

      const soqlQuery = syncType === 'incremental'
        ? `${query} WHERE LastModifiedDate > ${this.getLastSyncDate(integrationId)}`
        : query;

      const response = await this.client.get(
        `/services/data/v56.0/query?q=${encodeURIComponent(soqlQuery)}`
      );

      let recordsProcessed = 0;
      let recordsCreated = 0;
      let recordsUpdated = 0;
      let recordsFailed = 0;

      if (response.data && response.data.records) {
        for (const dealData of response.data.records) {
          try {
            const mappedData = this.mapFields(dealData, this.integration.field_mappings);

            const deal = {
              crm_deal_id: dealData.Id,
              crm_integration_id: integrationId,
              user_id: mappedData.OwnerId,
              deal_name: dealData.Name,
              stage: mappedData.StageName,
              value: mappedData.Amount,
              currency: mappedData.CurrencyIsoCode || 'USD',
              close_probability: mappedData.Probability,
              expected_close_date: dealData.CloseDate ? new Date(dealData.CloseDate) : null,
              properties: mappedData,
              created_at_crm: new Date(dealData.CreatedDate),
              updated_at_crm: new Date(dealData.LastModifiedDate),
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

  private getLastSyncDate(integrationId: string): string {
    // Simplified - in reality would query the database
    const lastWeek = new Date();
    lastWeek.setDate(lastWeek.getDate() - 7);
    return lastWeek.toISOString();
  }
}
