const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
const cron = require('node-cron');
const path = require('path');
require('dotenv').config();

// Import configurations and services
const config = require('./src/config');
const logger = require('./src/utils/logger');
const InMemoryDatabase = require('./src/models/database');
const eventBus = require('./src/services/eventBus');
const WebhookDeliveryService = require('./src/services/webhookDelivery');
const { LeadScoringService, CRMSyncService } = require('./src/services/leadScoring');

// Import controllers
const WebhookController = require('./src/controllers/webhookController');
const EventController = require('./src/controllers/eventController');

// Import routes
const webhookRoutes = require('./src/routes/webhookRoutes');
const eventRoutes = require('./src/routes/eventRoutes');

// Initialize services
const database = new InMemoryDatabase();
const deliveryService = new WebhookDeliveryService(database);
const leadScoringService = new LeadScoringService(database);
const crmSyncService = new CRMSyncService(database);

// Initialize controllers
const webhookController = new WebhookController(database, eventBus, deliveryService);
const eventController = new EventController(database, eventBus, deliveryService);

// Set controllers in routes
webhookRoutes.setWebhookController(webhookController);
eventRoutes.setEventController(eventController);

const app = express();

// Security and middleware
app.use(helmet({
  contentSecurityPolicy: false, // Disable for webhook payloads
  crossOriginEmbedderPolicy: false
}));

app.use(cors({
  origin: process.env.ALLOWED_ORIGINS ? process.env.ALLOWED_ORIGINS.split(',') : '*',
  credentials: true
}));

app.use(compression());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Request logging
app.use((req, res, next) => {
  logger.info('Incoming request', {
    method: req.method,
    url: req.url,
    ip: req.ip,
    userAgent: req.get('User-Agent')
  });
  next();
});

// Health check endpoint
app.get('/health', (req, res) => {
  const eventBusStatus = eventBus.getStatus();
  
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    version: '1.0.0',
    services: {
      database: {
        status: 'healthy',
        webhooks_count: database.webhooks.size,
        events_count: database.events.size,
        deliveries_count: database.deliveries.size
      },
      eventBus: {
        ...eventBusStatus
      },
      webhookDelivery: {
        status: 'healthy',
        active_deliveries: deliveryService.activeDeliveries.size,
        queued_deliveries: deliveryService.deliveryQueue.length
      }
    }
  });
});

// API routes
app.use('/api', webhookRoutes);
app.use('/api', eventRoutes);

// Dashboard routes
app.get('/dashboard', (req, res) => {
  const stats = database.getDeliveryStats();
  const leadAnalytics = leadScoringService.getLeadScoringAnalytics();
  const syncHealth = crmSyncService.getSyncHealth();
  
  res.json({
    overview: {
      total_webhooks: database.webhooks.size,
      active_webhooks: Array.from(database.webhooks.values()).filter(w => w.is_active).length,
      total_events: database.events.size,
      total_deliveries: database.deliveries.size,
      ...stats
    },
    lead_scoring: leadAnalytics,
    sync_health: syncHealth,
    recent_activity: {
      latest_events: Array.from(database.events.values())
        .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
        .slice(0, 10),
      latest_deliveries: Array.from(database.deliveries.values())
        .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
        .slice(0, 10)
    }
  });
});

// Analytics endpoint
app.get('/analytics', (req, res) => {
  const { period = '24h' } = req.query;
  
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

  const events = Array.from(database.events.values()).filter(e => new Date(e.created_at) >= cutoffDate);
  const deliveries = Array.from(database.deliveries.values()).filter(d => new Date(d.created_at) >= cutoffDate);

  // Event type distribution
  const eventTypes = {};
  events.forEach(event => {
    eventTypes[event.event_type] = (eventTypes[event.event_type] || 0) + 1;
  });

  // Delivery success rates
  const deliveryStats = {};
  deliveries.forEach(delivery => {
    if (!deliveryStats[delivery.status]) {
      deliveryStats[delivery.status] = 0;
    }
    deliveryStats[delivery.status]++;
  });

  // Performance metrics
  const successfulDeliveries = deliveries.filter(d => d.status === 'success');
  const latencies = successfulDeliveries
    .filter(d => d.response_status)
    .map(d => new Date(d.last_attempt_at).getTime() - new Date(d.created_at).getTime());

  const avgLatency = latencies.length > 0 ? 
    (latencies.reduce((sum, lat) => sum + lat, 0) / latencies.length) : 0;

  res.json({
    period,
    time_range: {
      from: cutoffDate.toISOString(),
      to: now.toISOString()
    },
    metrics: {
      events: {
        total: events.length,
        by_type: eventTypes
      },
      deliveries: {
        total: deliveries.length,
        by_status: deliveryStats,
        success_rate: deliveries.length > 0 ? 
          ((deliveryStats.success || 0) / deliveries.length * 100).toFixed(2) : 0,
        avg_latency_ms: Math.round(avgLatency)
      }
    }
  });
});

// Static file serving for docs (if served from same domain)
app.use('/docs', express.static(path.join(__dirname, 'docs')));

// Error handling middleware
app.use((error, req, res, next) => {
  logger.error('Unhandled error:', error);
  
  res.status(500).json({
    error: 'Internal server error',
    message: process.env.NODE_ENV === 'development' ? error.message : 'Something went wrong'
  });
});

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({
    error: 'Route not found',
    available_routes: [
      'GET /health',
      'GET /dashboard',
      'GET /analytics',
      'GET /api/events/types',
      'POST /api/events',
      'GET /api/events',
      'POST /api/webhooks',
      'GET /api/webhooks'
    ]
  });
});

// Schedule periodic tasks
cron.schedule('*/5 * * * *', async () => {
  // Process delivery queue every 5 minutes
  logger.info('Processing webhook delivery queue');
  await deliveryService.processDeliveryQueue();
});

cron.schedule('0 2 * * *', async () => {
  // Cleanup old data daily at 2 AM
  logger.info('Running daily data cleanup');
  database.cleanupOldData(config.retention.eventRetentionDays);
});

cron.schedule('0 */6 * * *', async () => {
  // Health check every 6 hours
  logger.info('Running system health check');
  const eventBusStatus = eventBus.getStatus();
  if (!eventBusStatus.isConnected) {
    logger.warn('EventBus connection issue detected, attempting reconnection...');
    try {
      await eventBus.connect();
    } catch (error) {
      logger.error('Failed to reconnect EventBus:', error);
    }
  }
});

// Graceful shutdown
process.on('SIGTERM', async () => {
  logger.info('Received SIGTERM, shutting down gracefully...');
  
  try {
    await eventBus.disconnect();
    logger.info('EventBus disconnected');
  } catch (error) {
    logger.error('Error disconnecting EventBus:', error);
  }
  
  process.exit(0);
});

process.on('SIGINT', async () => {
  logger.info('Received SIGINT, shutting down gracefully...');
  
  try {
    await eventBus.disconnect();
    logger.info('EventBus disconnected');
  } catch (error) {
    logger.error('Error disconnecting EventBus:', error);
  }
  
  process.exit(0);
});

// Start server
async function startServer() {
  try {
    // Connect to event bus (with graceful fallback for testing)
    try {
      await eventBus.connect();
    } catch (error) {
      if (process.env.NODE_ENV === 'test') {
        logger.warn('EventBus connection failed in test mode, continuing without it:', error.message);
      } else {
        throw error;
      }
    }
    
    // Subscribe to events for local processing
    await setupEventSubscriptions();
    
    const server = app.listen(config.server.port, () => {
      logger.info(`Webhook service started on port ${config.server.port}`, {
        nodeEnv: config.server.nodeEnv,
        eventBusConnected: eventBus.isConnected
      });
    });
    
    // Store server reference for graceful shutdown
    app.locals.server = server;
    
  } catch (error) {
    if (process.env.NODE_ENV === 'test') {
      // In test mode, don't fail hard on startup errors
      logger.warn('Failed to start server in test mode:', error.message);
      
      // Still try to start the HTTP server
      const server = app.listen(config.server.port, () => {
        logger.info(`Webhook service started on port ${config.server.port} (limited mode)`);
      });
      
      app.locals.server = server;
    } else {
      logger.error('Failed to start server:', error);
      process.exit(1);
    }
  }
}

// Setup event subscriptions for local processing
async function setupEventSubscriptions() {
  const eventTypes = [
    'customer.created',
    'search.performed',
    'lead.auto_qualified',
    'customer.enriched'
  ];
  
  for (const eventType of eventTypes) {
    await eventBus.subscribe(eventType, async (event) => {
      try {
        switch (eventType) {
          case 'customer.created':
            await handleCustomerCreated(event);
            break;
          case 'search.performed':
            await handleSearchPerformed(event);
            break;
          case 'lead.auto_qualified':
            await handleLeadAutoQualified(event);
            break;
          case 'customer.enriched':
            await handleCustomerEnriched(event);
            break;
        }
        
        // Mark event as processed
        database.markEventProcessed(event.event_id);
        
      } catch (error) {
        logger.error(`Error processing event ${event.event_id}:`, error);
      }
    });
  }
}

// Event handlers
async function handleCustomerCreated(event) {
  logger.info('Processing customer created event', {
    customerId: event.data.customer_id
  });
  
  // Create customer in database
  database.createCustomer({
    id: event.data.customer_id,
    email: event.data.email,
    company: event.data.company,
    search_behavior: {},
    crm_data: {}
  });
  
  // Sync to CRM
  try {
    await crmSyncService.syncCustomerToCRM(event.data.customer_id);
  } catch (error) {
    logger.error('Failed to sync customer to CRM:', error);
  }
}

async function handleSearchPerformed(event) {
  logger.info('Processing search performed event', {
    customerId: event.data.customer_id
  });
  
  // Update customer search behavior
  const customer = database.getCustomer(event.data.customer_id);
  if (customer) {
    const searchBehavior = customer.search_behavior || {};
    searchBehavior.searches_30d = (searchBehavior.searches_30d || 0) + 1;
    searchBehavior.last_search_at = new Date().toISOString();
    
    database.updateCustomer(event.data.customer_id, {
      search_behavior: searchBehavior
    });
    
    // Auto-qualify lead if search behavior suggests high intent
    if (searchBehavior.searches_30d >= 5) {
      await leadScoringService.autoQualifyLead(event.data.customer_id, searchBehavior);
    }
  }
}

async function handleLeadAutoQualified(event) {
  logger.info('Processing lead auto-qualified event', {
    leadId: event.data.lead_id,
    customerId: event.data.customer_id
  });
  
  // Create lead in CRM
  try {
    await crmSyncService.createLeadInCRM(event.data.lead_id);
  } catch (error) {
    logger.error('Failed to create lead in CRM:', error);
  }
}

async function handleCustomerEnriched(event) {
  logger.info('Processing customer enriched event', {
    customerId: event.data.customer_id
  });
  
  // Enrich customer data
  try {
    await crmSyncService.enrichCustomerFromCRM(event.data.customer_id, {
      company_size: event.data.company_size,
      industry: event.data.industry,
      fit_score: event.data.fit_score
    });
  } catch (error) {
    logger.error('Failed to enrich customer from CRM:', error);
  }
}

// Start the server
if (require.main === module) {
  startServer();
}

module.exports = app;