const crypto = require('crypto');
const axios = require('axios');
const { v4: uuidv4 } = require('uuid');
const logger = require('../utils/logger');
const config = require('../config');

class CircuitBreaker {
  constructor(options = {}) {
    this.threshold = options.threshold || config.circuitBreaker.threshold;
    this.timeout = options.timeout || config.circuitBreaker.timeoutMs;
    this.failureCount = 0;
    this.lastFailureTime = null;
    this.state = 'CLOSED'; // CLOSED, OPEN, HALF_OPEN
  }

  async call(fn, ...args) {
    if (this.state === 'OPEN') {
      if (Date.now() - this.lastFailureTime > this.timeout) {
        this.state = 'HALF_OPEN';
      } else {
        throw new Error('Circuit breaker is OPEN');
      }
    }

    try {
      const result = await fn(...args);
      this.onSuccess();
      return result;
    } catch (error) {
      this.onFailure();
      throw error;
    }
  }

  onSuccess() {
    this.failureCount = 0;
    this.state = 'CLOSED';
  }

  onFailure() {
    this.failureCount++;
    this.lastFailureTime = Date.now();
    
    if (this.failureCount >= this.threshold) {
      this.state = 'OPEN';
    }
  }

  getState() {
    return {
      state: this.state,
      failureCount: this.failureCount,
      lastFailureTime: this.lastFailureTime
    };
  }
}

class WebhookDeliveryService {
  constructor(database) {
    this.database = database;
    this.circuitBreakers = new Map();
    this.deliveryQueue = [];
    this.isProcessing = false;
    this.maxConcurrentDeliveries = 10;
    this.activeDeliveries = new Set();
  }

  // Generate webhook signature
  generateSignature(payload, secret) {
    const hmac = crypto.createHmac('sha256', secret);
    hmac.update(JSON.stringify(payload));
    return `sha256=${hmac.digest('hex')}`;
  }

  // Generate idempotency key
  generateIdempotencyKey(webhookId, eventId) {
    return crypto.createHash('sha256')
      .update(`${webhookId}:${eventId}`)
      .digest('hex');
  }

  // Check if event was already processed (idempotency)
  isDuplicateDelivery(webhookId, eventId) {
    const idempotencyKey = this.generateIdempotencyKey(webhookId, eventId);
    // Check recent deliveries (last 24 hours)
    const recentDeliveries = this.database.getDeliveriesByWebhook(webhookId, 1000);
    return recentDeliveries.some(delivery => 
      delivery.idempotency_key === idempotencyKey && delivery.status === 'success'
    );
  }

  // Get or create circuit breaker for webhook
  getCircuitBreaker(webhookId) {
    if (!this.circuitBreakers.has(webhookId)) {
      this.circuitBreakers.set(webhookId, new CircuitBreaker());
    }
    return this.circuitBreakers.get(webhookId);
  }

  // Check rate limiting
  checkRateLimit(webhook, eventType) {
    // Simple rate limiting implementation
    // In production, this should use Redis or similar for distributed rate limiting
    const now = new Date();
    const hourAgo = new Date(now.getTime() - 60 * 60 * 1000);
    
    const recentDeliveries = this.database.getDeliveriesByWebhook(webhook.id, 1000)
      .filter(d => new Date(d.created_at) > hourAgo);

    if (recentDeliveries.length >= webhook.rate_limit) {
      logger.warn(`Rate limit exceeded for webhook ${webhook.id}`, {
        webhookId: webhook.id,
        recentCount: recentDeliveries.length,
        limit: webhook.rate_limit
      });
      return false;
    }

    return true;
  }

  // Deliver webhook with retry logic
  async deliverWebhook(webhook, event) {
    // Check if already delivered (idempotency)
    if (this.isDuplicateDelivery(webhook.id, event.event_id)) {
      logger.info(`Skipping duplicate delivery for webhook ${webhook.id}`, {
        webhookId: webhook.id,
        eventId: event.event_id
      });
      return;
    }

    // Check rate limit
    if (!this.checkRateLimit(webhook, event.event_type)) {
      throw new Error('Rate limit exceeded');
    }

    // Create delivery record
    const delivery = this.database.storeDelivery({
      webhook_id: webhook.id,
      event_id: event.event_id,
      event_type: event.event_type,
      payload: event,
      status: 'pending',
      attempts: 0
    });

    const deliveryId = delivery.id;
    const idempotencyKey = this.generateIdempotencyKey(webhook.id, event.event_id);

    // Update delivery with idempotency key
    this.database.updateDelivery(deliveryId, { idempotency_key: idempotencyKey });

    try {
      await this.attemptDelivery(webhook, event, deliveryId, idempotencyKey, 0);
    } catch (error) {
      logger.error('All delivery attempts failed:', error);
      // Move to dead letter queue
      await this.moveToDeadLetterQueue(delivery, error);
    }
  }

  // Attempt delivery with exponential backoff
  async attemptDelivery(webhook, event, deliveryId, idempotencyKey, attemptNumber) {
    const circuitBreaker = this.getCircuitBreaker(webhook.id);

    return circuitBreaker.call(async () => {
      const payload = {
        id: uuidv4(),
        webhook_id: webhook.id,
        event_id: event.event_id,
        event_type: event.event_type,
        delivered_at: new Date().toISOString(),
        data: event.data
      };

      const signature = this.generateSignature(payload, webhook.secret);
      const timestamp = Math.floor(Date.now() / 1000);

      const headers = {
        'Content-Type': 'application/json',
        'User-Agent': 'PartsFinder-Webhook/1.0',
        'X-Webhook-Signature': signature,
        'X-Webhook-ID': payload.id,
        'X-Webhook-Timestamp': timestamp.toString()
      };

      const config = {
        method: 'POST',
        url: webhook.url,
        headers: headers,
        data: payload,
        timeout: webhook.timeout_ms,
        validateStatus: () => true // Don't throw on non-2xx status codes
      };

      logger.info(`Attempting webhook delivery`, {
        deliveryId,
        webhookId: webhook.id,
        eventId: event.event_id,
        attempt: attemptNumber + 1
      });

      const response = await axios(config);

      // Update delivery record
      this.database.updateDelivery(deliveryId, {
        status: response.status >= 200 && response.status < 300 ? 'success' : 'failed',
        attempts: attemptNumber + 1,
        response_status: response.status,
        response_body: response.data ? JSON.stringify(response.data).substring(0, 1000) : null,
        error_message: response.status >= 200 && response.status < 300 ? null : `HTTP ${response.status}`
      });

      // Update webhook stats
      const updates = {
        last_used_at: new Date().toISOString(),
        success_count: webhook.success_count + (response.status >= 200 && response.status < 300 ? 1 : 0),
        failure_count: webhook.failure_count + (response.status >= 200 && response.status < 300 ? 0 : 1)
      };

      if (response.status >= 200 && response.status < 300) {
        updates.last_failure_at = null;
      } else {
        updates.last_failure_at = new Date().toISOString();
      }

      this.database.updateWebhook(webhook.id, updates);

      if (response.status >= 200 && response.status < 300) {
        logger.info(`Webhook delivery successful`, {
          deliveryId,
          webhookId: webhook.id,
          eventId: event.event_id,
          statusCode: response.status
        });
        return;
      }

      // Handle retryable failures
      const isRetryable = response.status >= 500 || response.status === 408 || response.status === 429;
      
      if (isRetryable && attemptNumber < config.webhook.maxRetries) {
        const delay = config.webhook.retryDelays[attemptNumber] * 1000; // Convert to ms
        logger.warn(`Webhook delivery failed, retrying in ${delay}ms`, {
          deliveryId,
          webhookId: webhook.id,
          eventId: event.event_id,
          statusCode: response.status,
          attempt: attemptNumber + 1,
          maxAttempts: config.webhook.maxRetries
        });

        await new Promise(resolve => setTimeout(resolve, delay));
        return this.attemptDelivery(webhook, event, deliveryId, idempotencyKey, attemptNumber + 1);
      }

      throw new Error(`Webhook delivery failed after ${attemptNumber + 1} attempts: HTTP ${response.status}`);
    });
  }

  // Move failed delivery to dead letter queue
  async moveToDeadLetterQueue(delivery, error) {
    // In a real implementation, this would move to a DLQ in RabbitMQ or similar
    logger.error(`Moving delivery to dead letter queue`, {
      deliveryId: delivery.id,
      webhookId: delivery.webhook_id,
      eventId: delivery.event_id,
      error: error.message
    });

    this.database.updateDelivery(delivery.id, {
      status: 'dead_letter',
      error_message: error.message,
      moved_to_dlq_at: new Date().toISOString()
    });
  }

  // Process webhook delivery queue
  async processDeliveryQueue() {
    if (this.isProcessing) {
      return;
    }

    this.isProcessing = true;

    try {
      // Get pending deliveries
      const pendingDeliveries = Array.from(this.deliveryQueue);
      this.deliveryQueue = [];

      for (const { webhook, event } of pendingDeliveries) {
        if (this.activeDeliveries.size >= this.maxConcurrentDeliveries) {
          break;
        }

        this.activeDeliveries.add(webhook.id);
        
        this.deliverWebhook(webhook, event).finally(() => {
          this.activeDeliveries.delete(webhook.id);
        });
      }
    } finally {
      this.isProcessing = false;
    }
  }

  // Queue webhook for delivery
  queueWebhook(webhook, event) {
    this.deliveryQueue.push({ webhook, event });
    
    // Start processing if not already processing
    if (!this.isProcessing) {
      setImmediate(() => this.processDeliveryQueue());
    }
  }

  // Retry failed delivery manually
  async retryDelivery(deliveryId) {
    const delivery = this.database.getDelivery(deliveryId);
    if (!delivery) {
      throw new Error('Delivery not found');
    }

    const webhook = this.database.getWebhook(delivery.webhook_id);
    if (!webhook) {
      throw new Error('Webhook not found');
    }

    const event = this.database.getEvent(delivery.event_id);
    if (!event) {
      throw new Error('Event not found');
    }

    logger.info(`Retrying webhook delivery`, {
      deliveryId,
      webhookId: webhook.id,
      eventId: event.event_id
    });

    // Reset delivery status
    this.database.updateDelivery(deliveryId, {
      status: 'pending',
      attempts: 0,
      error_message: null,
      response_status: null,
      response_body: null
    });

    return this.deliverWebhook(webhook, event);
  }

  // Get delivery statistics
  getDeliveryStats(webhookId = null) {
    return this.database.getDeliveryStats(webhookId);
  }

  // Get circuit breaker status for all webhooks
  getCircuitBreakerStatus() {
    const status = {};
    for (const [webhookId, circuitBreaker] of this.circuitBreakers) {
      status[webhookId] = circuitBreaker.getState();
    }
    return status;
  }
}

module.exports = WebhookDeliveryService;