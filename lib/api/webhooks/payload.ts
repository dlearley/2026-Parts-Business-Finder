import { WebhookEvent } from './webhook.service';

export interface WebhookPayload {
  id: string;              // Webhook delivery ID
  event: WebhookEvent;
  timestamp: string;
  apiVersion: string;      // Which API version this is for
  data: Record<string, any>;  // Event-specific data
  signature: string;       // HMAC-SHA256 signature
}
