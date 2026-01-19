const amqp = require('amqplib');
const { v4: uuidv4 } = require('uuid');
const logger = require('../utils/logger');
const config = require('../config');

class EventBus {
  constructor() {
    this.connection = null;
    this.channel = null;
    this.exchangeName = 'parts_finder_events';
    this.isConnected = false;
    this.subscribers = new Map();
  }

  async connect() {
    try {
      this.connection = await amqp.connect(config.messageQueue.rabbitmqUrl);
      this.channel = await this.connection.createChannel();
      
      // Declare exchange
      await this.channel.assertExchange(this.exchangeName, 'topic', { durable: true });
      
      this.isConnected = true;
      logger.info('EventBus connected to RabbitMQ');
      
      // Handle connection errors
      this.connection.on('error', (error) => {
        logger.error('EventBus connection error:', error);
        this.isConnected = false;
      });
      
      this.connection.on('close', () => {
        logger.warn('EventBus connection closed');
        this.isConnected = false;
      });
      
    } catch (error) {
      logger.error('Failed to connect to EventBus:', error);
      
      // In test environment, continue without message queue
      if (config.server.nodeEnv === 'test') {
        logger.warn('Running in test mode without EventBus connection');
        this.isConnected = false;
        return;
      }
      
      throw error;
    }
  }

  async disconnect() {
    if (this.channel) {
      await this.channel.close();
    }
    if (this.connection) {
      await this.connection.close();
    }
    this.isConnected = false;
    logger.info('EventBus disconnected');
  }

  // Publish event to the bus
  async publish(eventType, data, options = {}) {
    if (!this.isConnected) {
      throw new Error('EventBus not connected');
    }

    const event = {
      event_id: uuidv4(),
      event_type: eventType,
      created_at: new Date().toISOString(),
      version: options.version || '1.0',
      data: data
    };

    const routingKey = eventType;
    const message = JSON.stringify(event);

    try {
      // Publish to exchange with routing key
      this.channel.publish(
        this.exchangeName,
        routingKey,
        Buffer.from(message),
        {
          contentType: 'application/json',
          contentEncoding: 'utf-8',
          messageId: event.event_id,
          timestamp: Date.now(),
          persistent: true
        }
      );

      logger.info(`Event published: ${eventType}`, { eventId: event.event_id });
      
      // Also trigger local subscribers immediately
      await this.triggerLocalSubscribers(eventType, event);
      
      return event;
    } catch (error) {
      logger.error('Failed to publish event:', error);
      throw error;
    }
  }

  // Subscribe to event types
  async subscribe(eventType, handler) {
    if (!this.isConnected) {
      throw new Error('EventBus not connected');
    }

    // Create queue for this subscriber
    const queueName = `webhook_service_${eventType}_${uuidv4().slice(0, 8)}`;
    
    await this.channel.assertQueue(queueName, { 
      durable: true,
      exclusive: false,
      autoDelete: true,
      arguments: {
        'x-message-ttl': 300000 // 5 minutes
      }
    });

    // Bind queue to exchange with routing key
    await this.channel.bindQueue(queueName, this.exchangeName, eventType);

    // Set up consumer
    await this.channel.consume(queueName, async (message) => {
      if (message) {
        try {
          const event = JSON.parse(message.content.toString());
          await handler(event);
          this.channel.ack(message);
        } catch (error) {
          logger.error('Error processing event:', error);
          // Reject message and requeue
          this.channel.nack(message, false, true);
        }
      }
    }, { noAck: false });

    // Store subscription for cleanup
    if (!this.subscribers.has(eventType)) {
      this.subscribers.set(eventType, []);
    }
    this.subscribers.get(eventType).push({ queueName, handler });

    logger.info(`Subscribed to event type: ${eventType}`);
  }

  // Trigger local subscribers (for same-process events)
  async triggerLocalSubscribers(eventType, event) {
    const subs = this.subscribers.get(eventType) || [];
    for (const { handler } of subs) {
      try {
        await handler(event);
      } catch (error) {
        logger.error('Error in local subscriber:', error);
      }
    }
  }

  // Unsubscribe from event type
  async unsubscribe(eventType) {
    const subs = this.subscribers.get(eventType);
    if (subs) {
      for (const { queueName } of subs) {
        try {
          await this.channel.deleteQueue(queueName);
        } catch (error) {
          logger.warn(`Failed to delete queue ${queueName}:`, error);
        }
      }
      this.subscribers.delete(eventType);
      logger.info(`Unsubscribed from event type: ${eventType}`);
    }
  }

  // Get event bus status
  getStatus() {
    return {
      isConnected: this.isConnected,
      subscribersCount: Array.from(this.subscribers.values()).reduce((total, subs) => total + subs.length, 0),
      exchangeName: this.exchangeName
    };
  }
}

module.exports = new EventBus();