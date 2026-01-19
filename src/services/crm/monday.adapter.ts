import { BaseCRMAdapter } from '../base-adapter';
import { CRMIntegration, SyncType, CRMSyncLog } from '../../types/analytics.types';
import axios from 'axios';

export class MondayAdapter extends BaseCRMAdapter {
  private apiToken: string;

  constructor(integration: CRMIntegration) {
    super(integration);
    this.apiToken = integration.config.apiToken || '';
    this.client = this.createClient();
  }

  protected createClient() {
    return axios.create({
      baseURL: 'https://api.monday.com/v2',
      timeout: 30000,
      headers: {
        'Content-Type': 'application/json',
        'Authorization': this.apiToken,
      },
    });
  }

  async connect(config: Record<string, any>): Promise<boolean> {
    try {
      this.apiToken = config.apiToken;
      this.integration.config = config;
      const response = await this.client.post('/', { query: '{ boards { id name } }' });
      return response.status === 200 && !response.data.errors;
    } catch (error) {
      console.error('Failed to connect to Monday.com:', error);
      return false;
    }
  }

  async syncLeads(integrationId: string, syncType: SyncType): Promise<CRMSyncLog> {
    const syncLog = await this.createSyncLog(integrationId, syncType);

    try {
      // Monday.com uses boards and items - need to configure which board contains leads
      const leadBoardId = this.integration.config.leadBoardId;
      if (!leadBoardId) {
        throw new Error('Lead board ID not configured');
      }

      const query = `
        query {
          boards(ids: [${leadBoardId}]) {
            items {
              id
              name
              column_values {
                id
                text
                value
              }
              created_at
              updated_at
            }
          }
        }
      `;

      const response = await this.client.post('', { query });

      let recordsProcessed = 0;
      let recordsCreated = 0;
      let recordsUpdated = 0;
      let recordsFailed = 0;

      if (response.data && response.data.data && response.data.data.boards) {
        const board = response.data.data.boards[0];
        if (board && board.items) {
          for (const item of board.items) {
            try {
              const properties = this.mapColumnValues(item.column_values);
              
              const lead = {
                crm_lead_id: item.id,
                crm_integration_id: integrationId,
                user_id: null,
                source: 'monday',
                status: properties.status,
                quality_score: properties.score,
                value: properties.value,
                probability: properties.probability,
                properties: { ...properties, item_name: item.name },
                created_at_crm: new Date(item.created_at),
                updated_at_crm: new Date(item.updated_at),
              };

              await this.saveLead(lead);
              recordsProcessed++;
              recordsCreated++;

            } catch (error) {
              recordsFailed++;
            }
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
      const dealBoardId = this.integration.config.dealBoardId;
      if (!dealBoardId) {
        throw new Error('Deal board ID not configured');
      }

      const query = `
        query {
          boards(ids: [${dealBoardId}]) {
            items {
              id
              name
              column_values {
                id
                text
                value
              }
              created_at
              updated_at
            }
          }
        }
      `;

      const response = await this.client.post('', { query });

      let recordsProcessed = 0;
      let recordsCreated = 0;
      let recordsUpdated = 0;
      let recordsFailed = 0;

      if (response.data && response.data.data && response.data.data.boards) {
        const board = response.data.data.boards[0];
        if (board && board.items) {
          for (const item of board.items) {
            try {
              const properties = this.mapColumnValues(item.column_values);
              
              const deal = {
                crm_deal_id: item.id,
                crm_integration_id: integrationId,
                user_id: null,
                deal_name: item.name,
                stage: properties.stage,
                value: properties.value,
                currency: properties.currency || 'USD',
                close_probability: properties.probability,
                expected_close_date: properties.expected_close_date ? new Date(properties.expected_close_date) : null,
                properties: { ...properties, item_name: item.name },
                created_at_crm: new Date(item.created_at),
                updated_at_crm: new Date(item.updated_at),
              };

              await this.saveDeal(deal);
              recordsProcessed++;
              recordsCreated++;

            } catch (error) {
              recordsFailed++;
            }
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

  private mapColumnValues(columnValues: any[]): Record<string, any> {
    const mapped: Record<string, any> = {};
    
    for (const col of columnValues) {
      if (col.value) {
        try {
          const parsed = JSON.parse(col.value);
          if (parsed.text) {
            mapped[col.id] = parsed.text;
          } else if (parsed.date) {
            mapped[col.id] = parsed.date;
          } else if (parsed.num) {
            mapped[col.id] = parseFloat(parsed.num);
          } else {
            mapped[col.id] = parsed;
          }
        } catch {
          mapped[col.id] = col.text || col.value;
        }
      } else {
        mapped[col.id] = col.text;
      }
    }
    
    return mapped;
  }
}
