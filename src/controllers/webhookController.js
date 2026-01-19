const Joi = require('joi');
const { v4: uuidv4 } = require('uuid');
const logger = require('../utils/logger');
const { eventSchemas } = require('../schemas/eventSchemas');

// Validation schemas
const createWebhookSchema = Joi.object({
  customer_id: Joi.string().required(),
  url: Joi.string().uri().required(),
  events: Joi.array().items(Joi.string()).required(),
  rate_limit: Joi.number().integer().min(0).default(1000),
  timeout_ms: Joi.number().integer().min(1000).max(60000).default(30000),
  headers: Joi.object().optional()
});

const updateWebhookSchema = Joi.object({
  url: Joi.string().uri().optional(),
  events: Joi.array().items(Joi.string()).optional(),
  is_active: Joi.boolean().optional(),
  rate_limit: Joi.number().integer().min(0).optional(),
  timeout_ms: Joi.number().integer().min(1000).max(60000).optional(),
  headers: Joi.object().optional()
});

const testWebhookSchema = Joi.object({
  event_type: Joi.string().required(),
  test_data: Joi.object().optional()
});

class WebhookController {
  constructor(database, eventBus, deliveryService) {
    this.database = database;
    this.eventBus = eventBus;
    this.deliveryService = deliveryService;
  }

  // Create a new webhook
  async createWebhook(req, res) {
    try {
      const { error, value } = createWebhookSchema.validate(req.body);
      if (error) {
        return res.status(400).json({
          error: 'Validation failed',
          details: error.details.map(d => d.message)
        });
      }

      // Generate webhook secret
      const secret = uuidv4().replace(/-/g, '');

      // Create webhook
      const webhook = this.database.createWebhook({
        customer_id: value.customer_id,
        url: value.url,
        secret: secret,
        events: value.events,
        rate_limit: value.rate_limit,
        timeout_ms: value.timeout_ms,
        headers: value.headers || {}
      });

      logger.info('Webhook created successfully', {
        webhookId: webhook.id,
        customerId: webhook.customer_id,
        eventTypes: webhook.events
      });

      res.status(201).json({
        message: 'Webhook created successfully',
        webhook: {
          id: webhook.id,
          customer_id: webhook.customer_id,
          url: webhook.url,
          events: webhook.events,
          is_active: webhook.is_active,
          rate_limit: webhook.rate_limit,
          timeout_ms: webhook.timeout_ms,
          created_at: webhook.created_at,
          secret: webhook.secret // Only shown once
        }
      });

    } catch (error) {
      logger.error('Failed to create webhook:', error);
      res.status(500).json({
        error: 'Failed to create webhook'
      });
    }
  }

  // Get all webhooks (with filtering)
  async getWebhooks(req, res) {
    try {
      const { customer_id, is_active, event_type, limit = 50, offset = 0 } = req.query;

      let webhooks = Array.from(this.database.webhooks.values());

      // Apply filters
      if (customer_id) {
        webhooks = webhooks.filter(w => w.customer_id === customer_id);
      }

      if (is_active !== undefined) {
        const active = is_active === 'true';
        webhooks = webhooks.filter(w => w.is_active === active);
      }

      if (event_type) {
        webhooks = webhooks.filter(w => w.events.includes(event_type));
      }

      // Sort by created_at descending
      webhooks.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

      // Apply pagination
      const paginatedWebhooks = webhooks.slice(parseInt(offset), parseInt(offset) + parseInt(limit));

      // Remove secret from response
      const sanitizedWebhooks = paginatedWebhooks.map(w => {
        const { secret, ...webhook } = w;
        return webhook;
      });

      res.json({
        webhooks: sanitizedWebhooks,
        pagination: {
          total: webhooks.length,
          limit: parseInt(limit),
          offset: parseInt(offset),
          has_more: webhooks.length > parseInt(offset) + parseInt(limit)
        }
      });

    } catch (error) {
      logger.error('Failed to get webhooks:', error);
      res.status(500).json({
        error: 'Failed to retrieve webhooks'
      });
    }
  }

  // Get specific webhook
  async getWebhook(req, res) {
    try {
      const { id } = req.params;
      const webhook = this.database.getWebhook(id);

      if (!webhook) {
        return res.status(404).json({
          error: 'Webhook not found'
        });
      }

      // Remove secret from response
      const { secret, ...sanitizedWebhook } = webhook;

      res.json({ webhook: sanitizedWebhook });

    } catch (error) {
      logger.error('Failed to get webhook:', error);
      res.status(500).json({
        error: 'Failed to retrieve webhook'
      });
    }
  }

  // Update webhook
  async updateWebhook(req, res) {
    try {
      const { id } = req.params;
      const { error, value } = updateWebhookSchema.validate(req.body);

      if (error) {
        return res.status(400).json({
          error: 'Validation failed',
          details: error.details.map(d => d.message)
        });
      }

      const webhook = this.database.getWebhook(id);
      if (!webhook) {
        return res.status(404).json({
          error: 'Webhook not found'
        });
      }

      const updatedWebhook = this.database.updateWebhook(id, value);

      logger.info('Webhook updated successfully', {
        webhookId: id,
        updates: value
      });

      // Remove secret from response
      const { secret, ...sanitizedWebhook } = updatedWebhook;

      res.json({
        message: 'Webhook updated successfully',
        webhook: sanitizedWebhook
      });

    } catch (error) {
      logger.error('Failed to update webhook:', error);
      res.status(500).json({
        error: 'Failed to update webhook'
      });
    }
  }

  // Delete webhook
  async deleteWebhook(req, res) {
    try {
      const { id } = req.params;
      const webhook = this.database.getWebhook(id);

      if (!webhook) {
        return res.status(404).json({
          error: 'Webhook not found'
        });
      }

      this.database.deleteWebhook(id);

      logger.info('Webhook deleted successfully', {
        webhookId: id
      });

      res.json({
        message: 'Webhook deleted successfully'
      });

    } catch (error) {
      logger.error('Failed to delete webhook:', error);
      res.status(500).json({
        error: 'Failed to delete webhook'
      });
    }
  }

  // Test webhook with sample payload
  async testWebhook(req, res) {
    try {
      const { id } = req.params;
      const { error, value } = testWebhookSchema.validate(req.body);

      if (error) {
        return res.status(400).json({
          error: 'Validation failed',
          details: error.details.map(d => d.message)
        });
      }

      const webhook = this.database.getWebhook(id);
      if (!webhook) {
        return res.status(404).json({
          error: 'Webhook not found'
        });
      }

      // Create test event
      const testEvent = {
        event_id: uuidv4(),
        event_type: value.event_type,
        created_at: new Date().toISOString(),
        version: '1.0',
        data: value.test_data || {
          message: 'This is a test webhook delivery',
          timestamp: new Date().toISOString(),
          webhook_id: webhook.id
        }
      };

      // Validate event against schema
      const eventSchema = eventSchemas[value.event_type];
      if (eventSchema) {
        const { error: schemaError } = eventSchema.validate(testEvent);
        if (schemaError) {
          return res.status(400).json({
            error: 'Test data does not match event schema',
            details: schemaError.details.map(d => d.message)
          });
        }
      }

      // Store test event
      this.database.storeEvent(testEvent);

      // Queue test delivery
      this.deliveryService.queueWebhook(webhook, testEvent);

      logger.info('Webhook test initiated', {
        webhookId: id,
        eventType: value.event_type,
        eventId: testEvent.event_id
      });

      res.json({
        message: 'Test webhook sent successfully',
        test_event: testEvent,
        delivery_id: testEvent.event_id
      });

    } catch (error) {
      logger.error('Failed to test webhook:', error);
      res.status(500).json({
        error: 'Failed to test webhook'
      });
    }
  }

  // Get webhook delivery history
  async getWebhookDeliveries(req, res) {
    try {
      const { id } = req.params;
      const { status, limit = 20, offset = 0 } = req.query;

      const webhook = this.database.getWebhook(id);
      if (!webhook) {
        return res.status(404).json({
          error: 'Webhook not found'
        });
      }

      let deliveries = this.database.getDeliveriesByWebhook(id, 1000);

      // Filter by status if provided
      if (status) {
        deliveries = deliveries.filter(d => d.status === status);
      }

      // Sort by created_at descending
      deliveries.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

      // Apply pagination
      const paginatedDeliveries = deliveries.slice(parseInt(offset), parseInt(offset) + parseInt(limit));

      res.json({
        deliveries: paginatedDeliveries,
        pagination: {
          total: deliveries.length,
          limit: parseInt(limit),
          offset: parseInt(offset),
          has_more: deliveries.length > parseInt(offset) + parseInt(limit)
        }
      });

    } catch (error) {
      logger.error('Failed to get webhook deliveries:', error);
      res.status(500).json({
        error: 'Failed to retrieve delivery history'
      });
    }
  }

  // Get webhook metrics
  async getWebhookMetrics(req, res) {
    try {
      const { id } = req.params;

      const webhook = this.database.getWebhook(id);
      if (!webhook) {
        return res.status(404).json({
          error: 'Webhook not found'
        });
      }

      const stats = this.deliveryService.getDeliveryStats(id);
      const circuitBreakerStatus = this.deliveryService.getCircuitBreakerStatus()[id];

      // Get recent activity (last 24 hours)
      const now = new Date();
      const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);
      const recentDeliveries = this.database.getDeliveriesByWebhook(id, 100)
        .filter(d => new Date(d.created_at) > yesterday);

      // Calculate latency statistics
      const successfulDeliveries = recentDeliveries.filter(d => d.status === 'success');
      const latencies = successfulDeliveries
        .filter(d => d.response_status)
        .map(d => new Date(d.last_attempt_at).getTime() - new Date(d.created_at).getTime());

      const avgLatency = latencies.length > 0 ? 
        (latencies.reduce((sum, lat) => sum + lat, 0) / latencies.length) : 0;

      const metrics = {
        ...stats,
        circuit_breaker: circuitBreakerStatus || { state: 'CLOSED', failureCount: 0 },
        recent_activity: {
          last_24h_deliveries: recentDeliveries.length,
          avg_latency_ms: Math.round(avgLatency),
          recent_failures: recentDeliveries.filter(d => d.status === 'failed').length
        },
        webhook_info: {
          created_at: webhook.created_at,
          last_used_at: webhook.last_used_at,
          is_active: webhook.is_active,
          events_subscribed: webhook.events
        }
      };

      res.json({ metrics });

    } catch (error) {
      logger.error('Failed to get webhook metrics:', error);
      res.status(500).json({
        error: 'Failed to retrieve metrics'
      });
    }
  }

  // Retry failed delivery
  async retryDelivery(req, res) {
    try {
      const { id, deliveryId } = req.params;

      const webhook = this.database.getWebhook(id);
      if (!webhook) {
        return res.status(404).json({
          error: 'Webhook not found'
        });
      }

      await this.deliveryService.retryDelivery(deliveryId);

      logger.info('Webhook delivery retry initiated', {
        webhookId: id,
        deliveryId
      });

      res.json({
        message: 'Delivery retry initiated successfully'
      });

    } catch (error) {
      logger.error('Failed to retry delivery:', error);
      res.status(500).json({
        error: error.message || 'Failed to retry delivery'
      });
    }
  }

  // Regenerate webhook secret
  async regenerateSecret(req, res) {
    try {
      const { id } = req.params;

      const webhook = this.database.getWebhook(id);
      if (!webhook) {
        return res.status(404).json({
          error: 'Webhook not found'
        });
      }

      const newSecret = uuidv4().replace(/-/g, '');
      const updatedWebhook = this.database.updateWebhook(id, {
        secret: newSecret
      });

      logger.info('Webhook secret regenerated', {
        webhookId: id
      });

      res.json({
        message: 'Webhook secret regenerated successfully',
        secret: newSecret // Only shown once
      });

    } catch (error) {
      logger.error('Failed to regenerate webhook secret:', error);
      res.status(500).json({
        error: 'Failed to regenerate secret'
      });
    }
  }
}

module.exports = WebhookController;