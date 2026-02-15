# Webhook Delivery System

## Overview

The webhook delivery system ensures reliable, secure delivery of events to subscriber endpoints. It features automatic retries with exponential backoff, HMAC signature verification, and comprehensive delivery tracking.

## Components

### 1. Event Producer Service

The event producer publishes events to Kafka topics for asynchronous processing.

```javascript
// services/webhookEventProducer.js
const { Kafka } = require('kafkajs');
const { v4: uuidv4 } = require('uuid');

const kafka = new Kafka({
  clientId: 'parts-finder-api',
  brokers: [
    process.env.KAFKA_BROKER_1 || 'kafka-1:9092',
    process.env.KAFKA_BROKER_2 || 'kafka-2:9092',
    process.env.KAFKA_BROKER_3 || 'kafka-3:9092'
  ],
  ssl: process.env.KAFKA_SSL === 'true',
  sasl: process.env.KAFKA_SASL_USERNAME ? {
    mechanism: 'plain',
    username: process.env.KAFKA_SASL_USERNAME,
    password: process.env.KAFKA_SASL_PASSWORD
  } : undefined
});

const producer = kafka.producer({
  retry: {
    initialRetryTime: 100,
    retries: 5
  }
});

class WebhookEventProducer {
  constructor() {
    this.isConnected = false;
  }

  async connect() {
    if (!this.isConnected) {
      await producer.connect();
      this.isConnected = true;
      console.log('Webhook event producer connected to Kafka');
    }
  }

  async disconnect() {
    if (this.isConnected) {
      await producer.disconnect();
      this.isConnected = false;
      console.log('Webhook event producer disconnected');
    }
  }

  async publishEvent(eventType, payload, organizationId) {
    await this.connect();

    const event = {
      eventId: uuidv4(),
      eventType,
      timestamp: Date.now(),
      organizationId,
      payload
    };

    const topic = `webhooks.${eventType}`;

    await producer.send({
      topic,
      messages: [
        {
          key: organizationId,
          value: JSON.stringify(event),
          headers: {
            'event-type': eventType,
            'organization-id': organizationId,
            'event-id': event.eventId
          }
        }
      ]
    });

    // Log event for audit trail
    await this.logEvent(event);

    return event;
  }

  async logEvent(event) {
    // Store event in audit log for compliance
    const { db } = require('../db');
    await db.query(
      `INSERT INTO webhook_event_log (event_id, event_type, organization_id, payload, created_at)
       VALUES ($1, $2, $3, $4, NOW())`,
      [event.eventId, event.eventType, event.organizationId, JSON.stringify(event.payload)]
    );
  }

  // Event type helpers
  async partCreated(part) {
    return this.publishEvent('part.created', {
      partId: part.id,
      sku: part.sku,
      name: part.name,
      categoryId: part.categoryId,
      supplierId: part.supplierId,
      createdBy: part.createdBy
    }, part.organizationId);
  }

  async partUpdated(part, changes, updatedBy) {
    return this.publishEvent('part.updated', {
      partId: part.id,
      sku: part.sku,
      changes: changes.map(c => ({
        field: c.field,
        oldValue: c.oldValue,
        newValue: c.newValue
      })),
      updatedBy
    }, part.organizationId);
  }

  async partDeleted(partId, organizationId, deletedBy) {
    return this.publishEvent('part.deleted', {
      partId,
      deletedBy
    }, organizationId);
  }

  async orderCreated(order) {
    return this.publishEvent('order.created', {
      orderId: order.id,
      orderNumber: order.orderNumber,
      customerId: order.customerId,
      totalAmount: order.totalAmount,
      currency: order.currency,
      status: order.status,
      itemCount: order.items.length,
      createdBy: order.createdBy
    }, order.organizationId);
  }

  async orderStatusChanged(order, oldStatus, newStatus) {
    return this.publishEvent('order.status_changed', {
      orderId: order.id,
      orderNumber: order.orderNumber,
      oldStatus,
      newStatus,
      customerId: order.customerId
    }, order.organizationId);
  }

  async inventoryLow(part, currentStock) {
    return this.publishEvent('inventory.low_stock', {
      partId: part.id,
      sku: part.sku,
      currentStock,
      reorderPoint: part.reorderPoint,
      reorderQuantity: part.reorderQuantity,
      location: part.location
    }, part.organizationId);
  }

  async inventoryRestocked(part, quantity, previousStock) {
    return this.publishEvent('inventory.restocked', {
      partId: part.id,
      sku: part.sku,
      quantity,
      previousStock,
      newStock: previousStock + quantity
    }, part.organizationId);
  }

  async priceChanged(part, oldPrice, newPrice, changedBy) {
    return this.publishEvent('part.price_changed', {
      partId: part.id,
      sku: part.sku,
      oldPrice,
      newPrice,
      currency: part.currency,
      changedBy
    }, part.organizationId);
  }

  async supplierUpdated(supplier, changes) {
    return this.publishEvent('supplier.updated', {
      supplierId: supplier.id,
      name: supplier.name,
      changes
    }, supplier.organizationId);
  }
}

module.exports = new WebhookEventProducer();
```

### 2. Webhook Consumer & Delivery Service

The consumer reads events from Kafka and delivers them to registered webhook endpoints.

```javascript
// services/webhookDeliveryService.js
const { Kafka } = require('kafkajs');
const axios = require('axios');
const crypto = require('crypto');
const { v4: uuidv4 } = require('uuid');
const { db } = require('../db');

const kafka = new Kafka({
  clientId: 'webhook-delivery-service',
  brokers: [
    process.env.KAFKA_BROKER_1 || 'kafka-1:9092',
    process.env.KAFKA_BROKER_2 || 'kafka-2:9092',
    process.env.KAFKA_BROKER_3 || 'kafka-3:9092'
  ]
});

const consumer = kafka.consumer({
  groupId: 'webhook-delivery-group',
  sessionTimeout: 30000,
  heartbeatInterval: 3000
});

// Retry delays in seconds (exponential backoff with jitter)
const RETRY_DELAYS = [60, 300, 900, 1800, 3600];
const MAX_RETRIES = 5;

class WebhookDeliveryService {
  constructor() {
    this.isRunning = false;
  }

  async start() {
    if (this.isRunning) return;

    await consumer.connect();

    // Subscribe to all webhook topics using regex
    await consumer.subscribe({ topics: [/webhooks\..*/] });

    this.isRunning = true;
    console.log('Webhook delivery service started');

    await consumer.run({
      eachMessage: async ({ topic, partition, message }) => {
        try {
          const event = JSON.parse(message.value.toString());
          const organizationId = message.headers['organization-id']?.toString() || event.organizationId;

          await this.deliverEvent(event, organizationId);

          // Commit offset after successful processing
          await consumer.commitOffsets([
            { topic, partition, offset: (BigInt(message.offset) + BigInt(1)).toString() }
          ]);
        } catch (error) {
          console.error('Error processing webhook event:', error);
          // Don't commit offset - will be retried
          throw error;
        }
      }
    });
  }

  async stop() {
    if (!this.isRunning) return;

    await consumer.disconnect();
    this.isRunning = false;
    console.log('Webhook delivery service stopped');
  }

  async deliverEvent(event, organizationId) {
    // Get active webhooks for this organization and event type
    const webhooks = await db.query(
      `SELECT * FROM webhooks 
       WHERE organization_id = $1 
       AND is_active = true
       AND $2 = ANY(event_types)`,
      [organizationId, event.eventType]
    );

    // Deliver to all matching webhooks in parallel
    const deliveryPromises = webhooks.map(webhook =>
      this.sendWebhook(webhook, event).catch(err => {
        console.error(`Failed to deliver to webhook ${webhook.id}:`, err.message);
      })
    );

    await Promise.all(deliveryPromises);
  }

  async sendWebhook(webhook, event, attempt = 1) {
    const payload = {
      eventId: event.eventId,
      eventType: event.eventType,
      timestamp: event.timestamp,
      data: event.payload
    };

    const signature = this.generateSignature(payload, webhook.secret);
    const deliveryId = uuidv4();
    const startTime = Date.now();

    const delivery = {
      id: deliveryId,
      webhookId: webhook.id,
      eventId: event.eventId,
      eventType: event.eventType,
      status: 'pending',
      attempt,
      createdAt: new Date()
    };

    try {
      const response = await axios.post(webhook.url, payload, {
        headers: {
          'Content-Type': 'application/json',
          'X-Webhook-Signature': `sha256=${signature}`,
          'X-Webhook-ID': webhook.id,
          'X-Event-ID': event.eventId,
          'X-Event-Type': event.eventType,
          'X-Attempt': attempt.toString(),
          'User-Agent': 'PartsFinder-Webhook/1.0'
        },
        timeout: 30000, // 30 second timeout
        validateStatus: () => true // Don't throw on non-2xx status
      });

      const responseTime = Date.now() - startTime;

      if (response.status >= 200 && response.status < 300) {
        delivery.status = 'delivered';
        delivery.responseStatus = response.status;
        delivery.responseTime = responseTime;
        delivery.responseBody = response.data ? JSON.stringify(response.data).substring(0, 1000) : null;
        delivery.completedAt = new Date();

        // Update webhook success metrics
        await this.updateWebhookMetrics(webhook.id, true);
      } else {
        // Non-success status code - treat as failure
        throw new Error(`HTTP ${response.status}`);
      }
    } catch (error) {
      const responseTime = Date.now() - startTime;

      delivery.status = 'failed';
      delivery.error = error.message;
      delivery.responseStatus = error.response?.status;
      delivery.responseTime = responseTime;
      delivery.completedAt = new Date();

      // Update webhook failure metrics
      await this.updateWebhookMetrics(webhook.id, false);

      // Schedule retry if applicable
      if (attempt < MAX_RETRIES) {
        await this.scheduleRetry(webhook, event, attempt);
      } else {
        // Max retries reached - send to dead letter queue
        await this.sendToDLQ(webhook, event, delivery);
      }
    }

    // Save delivery record
    await this.saveDelivery(delivery);

    return delivery;
  }

  generateSignature(payload, secret) {
    return crypto
      .createHmac('sha256', secret)
      .update(JSON.stringify(payload))
      .digest('hex');
  }

  async saveDelivery(delivery) {
    await db.query(
      `INSERT INTO webhook_deliveries 
       (id, webhook_id, event_id, event_type, status, attempt, 
        response_status, response_time, response_body, error, 
        created_at, completed_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
       ON CONFLICT (id) DO UPDATE SET
       status = EXCLUDED.status,
       response_status = EXCLUDED.response_status,
       response_time = EXCLUDED.response_time,
       response_body = EXCLUDED.response_body,
       error = EXCLUDED.error,
       completed_at = EXCLUDED.completed_at`,
      [
        delivery.id, delivery.webhookId, delivery.eventId, delivery.eventType,
        delivery.status, delivery.attempt, delivery.responseStatus,
        delivery.responseTime, delivery.responseBody, delivery.error,
        delivery.createdAt, delivery.completedAt
      ]
    );
  }

  async scheduleRetry(webhook, event, currentAttempt) {
    const delaySeconds = RETRY_DELAYS[currentAttempt - 1] || RETRY_DELAYS[RETRY_DELAYS.length - 1];
    const jitter = Math.floor(Math.random() * 60); // Add up to 60s jitter
    const totalDelay = delaySeconds + jitter;

    // Queue retry using delayed message or separate retry queue
    await db.query(
      `INSERT INTO webhook_retry_queue 
       (webhook_id, event_id, event_type, payload, attempt, scheduled_at, created_at)
       VALUES ($1, $2, $3, $4, $5, NOW() + INTERVAL '${totalDelay} seconds', NOW())`,
      [webhook.id, event.eventId, event.eventType, JSON.stringify(event), currentAttempt + 1]
    );

    console.log(`Scheduled retry ${currentAttempt + 1} for webhook ${webhook.id} in ${totalDelay}s`);
  }

  async sendToDLQ(webhook, event, delivery) {
    await db.query(
      `INSERT INTO webhook_dlq 
       (webhook_id, event_id, event_type, payload, last_error, 
        total_attempts, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, NOW())`,
      [webhook.id, event.eventId, event.eventType, JSON.stringify(event),
       delivery.error, MAX_RETRIES]
    );

    console.log(`Sent webhook ${webhook.id} event ${event.eventId} to DLQ`);

    // Optionally notify organization about failing webhook
    await this.notifyWebhookFailure(webhook);
  }

  async updateWebhookMetrics(webhookId, success) {
    await db.query(
      `UPDATE webhooks 
       SET 
         total_deliveries = total_deliveries + 1,
         successful_deliveries = successful_deliveries + CASE WHEN $2 THEN 1 ELSE 0 END,
         failed_deliveries = failed_deliveries + CASE WHEN $2 THEN 0 ELSE 1 END,
         last_delivered_at = CASE WHEN $2 THEN NOW() ELSE last_delivered_at END,
         success_rate = (successful_deliveries + CASE WHEN $2 THEN 1 ELSE 0 END)::float / 
                        NULLIF(total_deliveries + 1, 0) * 100
       WHERE id = $1`,
      [webhookId, success]
    );
  }

  async notifyWebhookFailure(webhook) {
    // Get recent failure stats
    const stats = await db.query(
      `SELECT COUNT(*) as failures 
       FROM webhook_deliveries 
       WHERE webhook_id = $1 
       AND status = 'failed'
       AND created_at > NOW() - INTERVAL '24 hours'`,
      [webhook.id]
    );

    if (stats[0].failures >= 10) {
      // Send notification to organization admins
      console.log(`Alert: Webhook ${webhook.id} has ${stats[0].failures} failures in 24h`);
      // Implementation: Send email/Slack notification
    }
  }
}

module.exports = new WebhookDeliveryService();
```

### 3. Retry Worker

Processes scheduled retries from the retry queue.

```javascript
// workers/webhookRetryWorker.js
const cron = require('node-cron');
const { db } = require('../db');
const webhookDeliveryService = require('../services/webhookDeliveryService');

class WebhookRetryWorker {
  constructor() {
    this.isRunning = false;
  }

  start() {
    // Run every minute
    cron.schedule('* * * * *', async () => {
      await this.processRetries();
    });

    console.log('Webhook retry worker started');
  }

  async processRetries() {
    try {
      // Get retries that are due
      const retries = await db.query(
        `SELECT * FROM webhook_retry_queue 
         WHERE scheduled_at <= NOW() 
         AND processed = false
         LIMIT 100`
      );

      for (const retry of retries) {
        try {
          // Get webhook details
          const webhook = await db.query(
            'SELECT * FROM webhooks WHERE id = $1',
            [retry.webhook_id]
          );

          if (!webhook[0] || !webhook[0].is_active) {
            // Mark as processed - webhook deleted or inactive
            await this.markProcessed(retry.id);
            continue;
          }

          // Attempt delivery
          const event = JSON.parse(retry.payload);
          await webhookDeliveryService.sendWebhook(
            webhook[0],
            event,
            retry.attempt
          );

          // Mark as processed
          await this.markProcessed(retry.id);
        } catch (error) {
          console.error(`Error processing retry ${retry.id}:`, error);
          // Will be picked up again in next cycle
        }
      }
    } catch (error) {
      console.error('Error in retry worker:', error);
    }
  }

  async markProcessed(retryId) {
    await db.query(
      'UPDATE webhook_retry_queue SET processed = true, processed_at = NOW() WHERE id = $1',
      [retryId]
    );
  }
}

module.exports = new WebhookRetryWorker();
```

## Delivery Security

### Webhook Signature Verification

Subscribers should verify webhook signatures using the secret provided during webhook creation:

```javascript
// Example: Verifying webhook signature
const crypto = require('crypto');

function verifyWebhookSignature(payload, signature, secret) {
  const expectedSignature = crypto
    .createHmac('sha256', secret)
    .update(JSON.stringify(payload))
    .digest('hex');

  const providedSignature = signature.replace('sha256=', '');

  return crypto.timingSafeEqual(
    Buffer.from(expectedSignature),
    Buffer.from(providedSignature)
  );
}

// Express middleware example
app.post('/webhooks/parts-finder', (req, res) => {
  const signature = req.headers['x-webhook-signature'];
  const secret = process.env.WEBHOOK_SECRET;

  if (!verifyWebhookSignature(req.body, signature, secret)) {
    return res.status(401).send('Invalid signature');
  }

  // Process webhook
  const event = req.body;
  console.log(`Received ${event.eventType}:`, event.data);

  res.status(200).send('OK');
});
```

### IP Allowlisting

For additional security, subscribers can allowlist our outgoing IP addresses:

```
# Parts Finder webhook IPs
52.0.0.0/16
54.0.0.0/16
```

## Monitoring & Observability

### Key Metrics

| Metric | Description | Alert Threshold |
|--------|-------------|-----------------|
| delivery_latency | Time to deliver webhook | p99 > 5s |
| delivery_success_rate | % of successful deliveries | < 95% |
| retry_queue_depth | Pending retries | > 1000 |
| dlq_depth | Dead letter queue size | > 100 |

### Health Checks

```javascript
// Health check endpoint
app.get('/health/webhooks', async (req, res) => {
  const checks = await Promise.all([
    checkKafkaConnection(),
    checkDatabaseConnection(),
    checkRetryQueueDepth()
  ]);

  const healthy = checks.every(c => c.healthy);

  res.status(healthy ? 200 : 503).json({
    status: healthy ? 'healthy' : 'unhealthy',
    checks: checks
  });
});
```
