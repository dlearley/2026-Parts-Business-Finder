const Joi = require('joi');
const logger = require('../utils/logger');
const { eventSchemas } = require('../schemas/eventSchemas');

// Validation schemas
const publishEventSchema = Joi.object({
  event_type: Joi.string().required(),
  data: Joi.object().required(),
  version: Joi.string().default('1.0')
});

const replayEventSchema = Joi.object({
  event_ids: Joi.array().items(Joi.string()).required(),
  target_webhooks: Joi.array().items(Joi.string()).optional()
});

class EventController {
  constructor(database, eventBus, deliveryService) {
    this.database = database;
    this.eventBus = eventBus;
    this.deliveryService = deliveryService;
  }

  // Publish a new event
  async publishEvent(req, res) {
    try {
      const { error, value } = publishEventSchema.validate(req.body);
      
      if (error) {
        return res.status(400).json({
          error: 'Validation failed',
          details: error.details.map(d => d.message)
        });
      }

      // Validate event against schema
      const eventSchema = eventSchemas[value.event_type];
      if (!eventSchema) {
        return res.status(400).json({
          error: 'Unknown event type',
          validTypes: Object.keys(eventSchemas)
        });
      }

      const eventData = {
        ...value,
        event_id: req.body.event_id || require('uuid').v4(),
        created_at: req.body.created_at || new Date().toISOString()
      };

      const { error: schemaError } = eventSchema.validate(eventData);
      if (schemaError) {
        return res.status(400).json({
          error: 'Event data does not match schema',
          details: schemaError.details.map(d => d.message)
        });
      }

      // Store event
      const event = this.database.storeEvent(eventData);

      // Publish to event bus
      await this.eventBus.publish(value.event_type, value.data, {
        version: value.version
      });

      // Get relevant webhooks and queue for delivery
      await this.queueWebhooksForEvent(event);

      logger.info('Event published successfully', {
        eventId: event.event_id,
        eventType: value.event_type,
        customerId: value.data.customer_id
      });

      res.status(201).json({
        message: 'Event published successfully',
        event: {
          event_id: event.event_id,
          event_type: event.event_type,
          created_at: event.created_at,
          version: event.version
        }
      });

    } catch (error) {
      logger.error('Failed to publish event:', error);
      res.status(500).json({
        error: 'Failed to publish event'
      });
    }
  }

  // Get event by ID
  async getEvent(req, res) {
    try {
      const { id } = req.params;
      const event = this.database.getEvent(id);

      if (!event) {
        return res.status(404).json({
          error: 'Event not found'
        });
      }

      res.json({ event });

    } catch (error) {
      logger.error('Failed to get event:', error);
      res.status(500).json({
        error: 'Failed to retrieve event'
      });
    }
  }

  // Get events with filtering and pagination
  async getEvents(req, res) {
    try {
      const { 
        event_type, 
        processed, 
        limit = 50, 
        offset = 0,
        from_date,
        to_date
      } = req.query;

      let events = Array.from(this.database.events.values());

      // Apply filters
      if (event_type) {
        events = events.filter(e => e.event_type === event_type);
      }

      if (processed !== undefined) {
        const isProcessed = processed === 'true';
        events = events.filter(e => e.processed === isProcessed);
      }

      if (from_date) {
        const from = new Date(from_date);
        events = events.filter(e => new Date(e.created_at) >= from);
      }

      if (to_date) {
        const to = new Date(to_date);
        events = events.filter(e => new Date(e.created_at) <= to);
      }

      // Sort by created_at descending
      events.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

      // Apply pagination
      const paginatedEvents = events.slice(parseInt(offset), parseInt(offset) + parseInt(limit));

      res.json({
        events: paginatedEvents,
        pagination: {
          total: events.length,
          limit: parseInt(limit),
          offset: parseInt(offset),
          has_more: events.length > parseInt(offset) + parseInt(limit)
        }
      });

    } catch (error) {
      logger.error('Failed to get events:', error);
      res.status(500).json({
        error: 'Failed to retrieve events'
      });
    }
  }

  // Queue webhooks for event delivery
  async queueWebhooksForEvent(event) {
    try {
      // Get all webhooks that are active and subscribed to this event type
      const webhooks = Array.from(this.database.webhooks.values())
        .filter(w => 
          w.is_active && 
          w.events.includes(event.event_type)
        );

      for (const webhook of webhooks) {
        this.deliveryService.queueWebhook(webhook, event);
      }

      logger.info(`Queued ${webhooks.length} webhooks for event`, {
        eventId: event.event_id,
        eventType: event.event_type,
        webhookCount: webhooks.length
      });

    } catch (error) {
      logger.error('Failed to queue webhooks for event:', error);
      throw error;
    }
  }

  // Replay events to webhooks
  async replayEvents(req, res) {
    try {
      const { error, value } = replayEventSchema.validate(req.body);
      
      if (error) {
        return res.status(400).json({
          error: 'Validation failed',
          details: error.details.map(d => d.message)
        });
      }

      const replayResults = [];
      const errors = [];

      for (const eventId of value.event_ids) {
        try {
          const event = this.database.getEvent(eventId);
          if (!event) {
            errors.push({
              event_id: eventId,
              error: 'Event not found'
            });
            continue;
          }

          let webhooks = [];
          if (value.target_webhooks && value.target_webhooks.length > 0) {
            // Specific webhooks
            for (const webhookId of value.target_webhooks) {
              const webhook = this.database.getWebhook(webhookId);
              if (webhook && webhook.is_active && webhook.events.includes(event.event_type)) {
                webhooks.push(webhook);
              }
            }
          } else {
            // All relevant webhooks
            webhooks = Array.from(this.database.webhooks.values())
              .filter(w => 
                w.is_active && 
                w.events.includes(event.event_type)
              );
          }

          // Queue for delivery
          for (const webhook of webhooks) {
            this.deliveryService.queueWebhook(webhook, event);
          }

          replayResults.push({
            event_id: eventId,
            event_type: event.event_type,
            webhook_count: webhooks.length,
            status: 'queued'
          });

        } catch (eventError) {
          errors.push({
            event_id: eventId,
            error: eventError.message
          });
        }
      }

      logger.info('Event replay initiated', {
        total_events: value.event_ids.length,
        successful: replayResults.length,
        failed: errors.length
      });

      res.json({
        message: 'Event replay initiated',
        results: replayResults,
        errors: errors,
        summary: {
          total_events: value.event_ids.length,
          queued_for_delivery: replayResults.length,
          failed: errors.length
        }
      });

    } catch (error) {
      logger.error('Failed to replay events:', error);
      res.status(500).json({
        error: 'Failed to replay events'
      });
    }
  }

  // Get event statistics
  async getEventStats(req, res) {
    try {
      const { period = '24h' } = req.query;
      
      const events = Array.from(this.database.events.values());
      const now = new Date();
      let cutoffDate;

      switch (period) {
        case '1h':
          cutoffDate = new Date(now.getTime() - 60 * 60 * 1000);
          break;
        case '24h':
          cutoffDate = new Date(now.getTime() - 24 * 60 * 60 * 1000);
          break;
        case '7d':
          cutoffDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
          break;
        case '30d':
          cutoffDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
          break;
        default:
          cutoffDate = new Date(now.getTime() - 24 * 60 * 60 * 1000);
      }

      const filteredEvents = events.filter(e => new Date(e.created_at) >= cutoffDate);

      // Group by event type
      const eventTypeStats = {};
      filteredEvents.forEach(event => {
        if (!eventTypeStats[event.event_type]) {
          eventTypeStats[event.event_type] = {
            count: 0,
            processed: 0,
            unprocessed: 0
          };
        }
        eventTypeStats[event.event_type].count++;
        if (event.processed) {
          eventTypeStats[event.event_type].processed++;
        } else {
          eventTypeStats[event.event_type].unprocessed++;
        }
      });

      const stats = {
        period,
        total_events: filteredEvents.length,
        processed_events: filteredEvents.filter(e => e.processed).length,
        unprocessed_events: filteredEvents.filter(e => !e.processed).length,
        event_types: eventTypeStats,
        time_range: {
          from: cutoffDate.toISOString(),
          to: now.toISOString()
        }
      };

      res.json({ stats });

    } catch (error) {
      logger.error('Failed to get event stats:', error);
      res.status(500).json({
        error: 'Failed to retrieve event statistics'
      });
    }
  }

  // Cleanup old events
  async cleanupEvents(req, res) {
    try {
      const { days = 30 } = req.body;
      
      const beforeCount = this.database.events.size;
      this.database.cleanupOldData(days);
      const afterCount = this.database.events.size;
      const deletedCount = beforeCount - afterCount;

      logger.info('Event cleanup completed', {
        deleted_events: deletedCount,
        days_older_than: days
      });

      res.json({
        message: 'Event cleanup completed',
        deleted_events: deletedCount,
        remaining_events: afterCount
      });

    } catch (error) {
      logger.error('Failed to cleanup events:', error);
      res.status(500).json({
        error: 'Failed to cleanup events'
      });
    }
  }

  // Validate event schema
  async validateEventSchema(req, res) {
    try {
      const { event_type } = req.params;
      const eventSchema = eventSchemas[event_type];
      
      if (!eventSchema) {
        return res.status(400).json({
          error: 'Unknown event type',
          validTypes: Object.keys(eventSchemas)
        });
      }

      const { error, value } = eventSchema.validate(req.body);
      
      if (error) {
        return res.status(400).json({
          valid: false,
          errors: error.details.map(d => d.message)
        });
      }

      res.json({
        valid: true,
        event: value
      });

    } catch (error) {
      logger.error('Failed to validate event schema:', error);
      res.status(500).json({
        error: 'Failed to validate event schema'
      });
    }
  }
}

module.exports = EventController;