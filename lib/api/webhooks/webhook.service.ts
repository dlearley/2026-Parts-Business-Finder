export enum WebhookEvent {
  BUSINESS_CREATED = 'business.created',
  BUSINESS_UPDATED = 'business.updated',
  BUSINESS_DELETED = 'business.deleted',
  SEARCH_COMPLETED = 'search.completed',
  SEARCH_SAVED = 'search.saved',
  ALERT_TRIGGERED = 'alert.triggered',
  MESSAGE_RECEIVED = 'message.received'
}

export interface Webhook {
  id: string;
  url: string;
  events: WebhookEvent[];
  secret: string;
  active: boolean;
  owner: string;
}

export class WebhookService {
  async createWebhook(params: {
    owner: string;
    url: string;
    events: WebhookEvent[];
  }): Promise<Webhook> {
    throw new Error('Not implemented');
  }

  async listWebhooks(owner: string): Promise<Webhook[]> {
    throw new Error('Not implemented');
  }

  async deleteWebhook(id: string, owner: string): Promise<void> {
    throw new Error('Not implemented');
  }
}
