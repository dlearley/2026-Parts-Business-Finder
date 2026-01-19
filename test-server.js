const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
const { v4: uuidv4 } = require('uuid');
require('dotenv').config();

// Import configurations and services
const config = require('./src/config');
const logger = require('./src/utils/logger');
const InMemoryDatabase = require('./src/models/database');
const WebhookDeliveryService = require('./src/services/webhookDelivery');
const { LeadScoringService, CRMSyncService } = require('./src/services/leadScoring');

// Import controllers
const WebhookController = require('./src/controllers/webhookController');
const EventController = require('./src/controllers/eventController');

// Import routes
const webhookRoutes = require('./src/routes/webhookRoutes');
const eventRoutes = require('./src/routes/eventRoutes');

// Initialize services (mock event bus for testing)
const database = new InMemoryDatabase();
const mockEventBus = {
  isConnected: false,
  subscribers: new Map(),
  async connect() {
    this.isConnected = false;
    logger.info('Mock EventBus initialized for testing');
  },
  async disconnect() {
    this.isConnected = false;
  },
  async publish() {
    logger.info('Mock: Event published (not actually sent)');
  },
  async subscribe() {
    logger.info('Mock: Subscribed to event');
  },
  getStatus() {
    return { isConnected: this.isConnected, subscribersCount: 0 };
  }
};

const deliveryService = new WebhookDeliveryService(database);
const leadScoringService = new LeadScoringService(database);
const crmSyncService = new CRMSyncService(database);

// Initialize controllers
const webhookController = new WebhookController(database, mockEventBus, deliveryService);
const eventController = new EventController(database, mockEventBus, deliveryService);

// Set controllers in routes
webhookRoutes.setWebhookController(webhookController);
eventRoutes.setEventController(eventController);

const app = express();

// Security and middleware
app.use(helmet({
  contentSecurityPolicy: false,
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
  const eventBusStatus = mockEventBus.getStatus();
  
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    version: '1.0.0',
    mode: 'test',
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
        active_deliveries: deliveryService.activeDeliveries ? deliveryService.activeDeliveries.size : 0,
        queued_deliveries: deliveryService.deliveryQueue ? deliveryService.deliveryQueue.length : 0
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

// Start server
async function startTestServer() {
  try {
    // Initialize mock services
    await mockEventBus.connect();
    
    const server = app.listen(config.server.port, () => {
      logger.info(`Test webhook service started on port ${config.server.port}`, {
        nodeEnv: config.server.nodeEnv
      });
    });
    
    return server;
  } catch (error) {
    logger.error('Failed to start test server:', error);
    throw error;
  }
}

// Start the server if called directly
if (require.main === module) {
  startTestServer().catch((error) => {
    console.error('Failed to start server:', error);
    process.exit(1);
  });
}

module.exports = app;
module.exports.startTestServer = startTestServer;