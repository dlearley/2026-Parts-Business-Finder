const request = require('supertest');
const app = require('../../server');

// Mock database for tests
const mockDatabase = {
  webhooks: new Map(),
  events: new Map(),
  deliveries: new Map(),
  leads: new Map(),
  customers: new Map(),
  
  createWebhook: jest.fn().mockImplementation((data) => {
    const webhook = {
      id: 'webhook-123',
      customer_id: data.customer_id,
      url: data.url,
      secret: 'test-secret',
      events: data.events || [],
      is_active: true,
      rate_limit: data.rate_limit || 1000,
      timeout_ms: data.timeout_ms || 30000,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      success_count: 0,
      failure_count: 0
    };
    this.webhooks.set(webhook.id, webhook);
    return webhook;
  }),
  
  getWebhook: jest.fn().mockImplementation((id) => this.webhooks.get(id)),
  getWebhooksByCustomer: jest.fn().mockImplementation((customerId) => 
    Array.from(this.webhooks.values()).filter(w => w.customer_id === customerId)
  ),
  updateWebhook: jest.fn().mockImplementation((id, updates) => {
    const webhook = this.webhooks.get(id);
    if (webhook) {
      const updated = { ...webhook, ...updates, updated_at: new Date().toISOString() };
      this.webhooks.set(id, updated);
      return updated;
    }
    return null;
  }),
  deleteWebhook: jest.fn().mockImplementation((id) => this.webhooks.delete(id)),
  storeEvent: jest.fn().mockImplementation((eventData) => {
    const event = {
      id: eventData.event_id,
      event_type: eventData.event_type,
      created_at: eventData.created_at,
      data: eventData.data,
      processed: false
    };
    this.events.set(event.id, event);
    return event;
  }),
  getEvent: jest.fn().mockImplementation((id) => this.events.get(id)),
  storeDelivery: jest.fn().mockImplementation((deliveryData) => {
    const delivery = {
      id: 'delivery-123',
      ...deliveryData,
      created_at: new Date().toISOString()
    };
    this.deliveries.set(delivery.id, delivery);
    return delivery;
  }),
  getDelivery: jest.fn().mockImplementation((id) => this.deliveries.get(id)),
  getDeliveriesByWebhook: jest.fn().mockImplementation((webhookId, limit) => 
    Array.from(this.deliveries.values()).filter(d => d.webhook_id === webhookId).slice(0, limit || 100)
  ),
  updateDelivery: jest.fn().mockImplementation((id, updates) => {
    const delivery = this.deliveries.get(id);
    if (delivery) {
      const updated = { ...delivery, ...updates };
      this.deliveries.set(id, updated);
      return updated;
    }
    return null;
  }),
  getDeliveryStats: jest.fn().mockImplementation(() => ({
    total: 100,
    successful: 95,
    failed: 5,
    pending: 0,
    success_rate: 95.0
  })),
  cleanupOldData: jest.fn()
};

describe('Webhook API', () => {
  beforeEach(() => {
    // Clear all mocks
    jest.clearAllMocks();
  });

  describe('POST /api/webhooks', () => {
    it('should create a new webhook', async () => {
      const webhookData = {
        customer_id: 'customer-123',
        url: 'https://example.com/webhook',
        events: ['customer.created', 'lead.auto_qualified'],
        rate_limit: 1000,
        timeout_ms: 30000
      };

      const response = await request(app)
        .post('/api/webhooks')
        .send(webhookData)
        .expect(201);

      expect(response.body.message).toBe('Webhook created successfully');
      expect(response.body.webhook).toHaveProperty('id');
      expect(response.body.webhook).toHaveProperty('secret');
      expect(response.body.webhook.url).toBe(webhookData.url);
      expect(response.body.webhook.events).toEqual(webhookData.events);
    });

    it('should return 400 for invalid webhook data', async () => {
      const invalidData = {
        customer_id: '', // Invalid: empty string
        url: 'invalid-url', // Invalid: not a URL
        events: [] // Invalid: empty array
      };

      const response = await request(app)
        .post('/api/webhooks')
        .send(invalidData)
        .expect(400);

      expect(response.body.error).toBe('Validation failed');
    });
  });

  describe('GET /api/webhooks', () => {
    it('should return list of webhooks', async () => {
      // Mock some webhooks
      mockDatabase.webhooks.set('webhook-1', {
        id: 'webhook-1',
        customer_id: 'customer-123',
        url: 'https://example1.com/webhook',
        events: ['customer.created'],
        is_active: true,
        created_at: new Date().toISOString()
      });

      mockDatabase.webhooks.set('webhook-2', {
        id: 'webhook-2',
        customer_id: 'customer-456',
        url: 'https://example2.com/webhook',
        events: ['lead.auto_qualified'],
        is_active: false,
        created_at: new Date().toISOString()
      });

      const response = await request(app)
        .get('/api/webhooks')
        .expect(200);

      expect(response.body.webhooks).toHaveLength(2);
      expect(response.body.webhooks[0]).not.toHaveProperty('secret');
      expect(response.body.pagination).toHaveProperty('total', 2);
    });

    it('should filter webhooks by customer_id', async () => {
      const response = await request(app)
        .get('/api/webhooks?customer_id=customer-123')
        .expect(200);

      // Should only return webhooks for the specified customer
      expect(response.body.webhooks.every(w => w.customer_id === 'customer-123')).toBe(true);
    });

    it('should filter webhooks by event_type', async () => {
      const response = await request(app)
        .get('/api/webhooks?event_type=customer.created')
        .expect(200);

      // Should only return webhooks that subscribe to the specified event
      expect(response.body.webhooks.every(w => w.events.includes('customer.created'))).toBe(true);
    });
  });

  describe('GET /api/webhooks/:id', () => {
    it('should return specific webhook', async () => {
      const webhookId = 'webhook-123';
      mockDatabase.webhooks.set(webhookId, {
        id: webhookId,
        customer_id: 'customer-123',
        url: 'https://example.com/webhook',
        events: ['customer.created'],
        is_active: true
      });

      const response = await request(app)
        .get(`/api/webhooks/${webhookId}`)
        .expect(200);

      expect(response.body.webhook.id).toBe(webhookId);
      expect(response.body.webhook).not.toHaveProperty('secret');
    });

    it('should return 404 for non-existent webhook', async () => {
      const response = await request(app)
        .get('/api/webhooks/non-existent')
        .expect(404);

      expect(response.body.error).toBe('Webhook not found');
    });
  });

  describe('PATCH /api/webhooks/:id', () => {
    it('should update webhook', async () => {
      const webhookId = 'webhook-123';
      const updates = {
        url: 'https://updated-example.com/webhook',
        is_active: false,
        rate_limit: 500
      };

      mockDatabase.webhooks.set(webhookId, {
        id: webhookId,
        customer_id: 'customer-123',
        url: 'https://example.com/webhook',
        events: ['customer.created'],
        is_active: true,
        rate_limit: 1000
      });

      const response = await request(app)
        .patch(`/api/webhooks/${webhookId}`)
        .send(updates)
        .expect(200);

      expect(response.body.message).toBe('Webhook updated successfully');
      expect(response.body.webhook.url).toBe(updates.url);
      expect(response.body.webhook.is_active).toBe(updates.is_active);
    });

    it('should return 404 for non-existent webhook', async () => {
      const updates = { url: 'https://updated.com/webhook' };

      const response = await request(app)
        .patch('/api/webhooks/non-existent')
        .send(updates)
        .expect(404);

      expect(response.body.error).toBe('Webhook not found');
    });
  });

  describe('DELETE /api/webhooks/:id', () => {
    it('should delete webhook', async () => {
      const webhookId = 'webhook-123';
      mockDatabase.webhooks.set(webhookId, {
        id: webhookId,
        customer_id: 'customer-123'
      });

      const response = await request(app)
        .delete(`/api/webhooks/${webhookId}`)
        .expect(200);

      expect(response.body.message).toBe('Webhook deleted successfully');
      expect(mockDatabase.webhooks.has(webhookId)).toBe(false);
    });

    it('should return 404 for non-existent webhook', async () => {
      const response = await request(app)
        .delete('/api/webhooks/non-existent')
        .expect(404);

      expect(response.body.error).toBe('Webhook not found');
    });
  });

  describe('POST /api/webhooks/:id/test', () => {
    it('should test webhook with sample payload', async () => {
      const webhookId = 'webhook-123';
      mockDatabase.webhooks.set(webhookId, {
        id: webhookId,
        customer_id: 'customer-123',
        url: 'https://example.com/webhook',
        events: ['customer.created'],
        is_active: true,
        secret: 'test-secret'
      });

      const testData = {
        event_type: 'customer.created',
        test_data: {
          customer_id: 'test-customer',
          email: 'test@example.com',
          company: 'Test Company'
        }
      };

      const response = await request(app)
        .post(`/api/webhooks/${webhookId}/test`)
        .send(testData)
        .expect(200);

      expect(response.body.message).toBe('Test webhook sent successfully');
      expect(response.body).toHaveProperty('test_event');
      expect(response.body).toHaveProperty('delivery_id');
    });

    it('should return 404 for non-existent webhook', async () => {
      const testData = {
        event_type: 'customer.created'
      };

      const response = await request(app)
        .post('/api/webhooks/non-existent/test')
        .send(testData)
        .expect(404);

      expect(response.body.error).toBe('Webhook not found');
    });
  });

  describe('GET /api/webhooks/:id/metrics', () => {
    it('should return webhook metrics', async () => {
      const webhookId = 'webhook-123';
      mockDatabase.webhooks.set(webhookId, {
        id: webhookId,
        customer_id: 'customer-123',
        url: 'https://example.com/webhook',
        events: ['customer.created'],
        is_active: true,
        created_at: new Date().toISOString()
      });

      const response = await request(app)
        .get(`/api/webhooks/${webhookId}/metrics`)
        .expect(200);

      expect(response.body.metrics).toHaveProperty('total');
      expect(response.body.metrics).toHaveProperty('successful');
      expect(response.body.metrics).toHaveProperty('failed');
      expect(response.body.metrics).toHaveProperty('circuit_breaker');
      expect(response.body.metrics).toHaveProperty('recent_activity');
      expect(response.body.metrics).toHaveProperty('webhook_info');
    });
  });

  describe('POST /api/webhooks/:id/deliveries/:deliveryId/retry', () => {
    it('should retry failed delivery', async () => {
      const webhookId = 'webhook-123';
      const deliveryId = 'delivery-123';

      mockDatabase.webhooks.set(webhookId, {
        id: webhookId,
        customer_id: 'customer-123',
        url: 'https://example.com/webhook',
        events: ['customer.created'],
        is_active: true
      });

      mockDatabase.deliveries.set(deliveryId, {
        id: deliveryId,
        webhook_id: webhookId,
        status: 'failed'
      });

      const response = await request(app)
        .post(`/api/webhooks/${webhookId}/deliveries/${deliveryId}/retry`)
        .expect(200);

      expect(response.body.message).toBe('Delivery retry initiated successfully');
    });
  });
});

describe('Event API', () => {
  describe('POST /api/events', () => {
    it('should publish a new event', async () => {
      const eventData = {
        event_type: 'customer.created',
        data: {
          customer_id: 'customer-123',
          email: 'customer@example.com',
          company: 'Example Corp'
        }
      };

      const response = await request(app)
        .post('/api/events')
        .send(eventData)
        .expect(201);

      expect(response.body.message).toBe('Event published successfully');
      expect(response.body.event).toHaveProperty('event_id');
      expect(response.body.event.event_type).toBe(eventData.event_type);
    });

    it('should return 400 for invalid event type', async () => {
      const eventData = {
        event_type: 'invalid.event.type',
        data: {}
      };

      const response = await request(app)
        .post('/api/events')
        .send(eventData)
        .expect(400);

      expect(response.body.error).toBe('Unknown event type');
    });

    it('should return 400 for event data that does not match schema', async () => {
      const eventData = {
        event_type: 'customer.created',
        data: {
          // Missing required fields
          customer_id: 'customer-123'
          // Missing email and company
        }
      };

      const response = await request(app)
        .post('/api/events')
        .send(eventData)
        .expect(400);

      expect(response.body.error).toBe('Event data does not match schema');
    });
  });

  describe('GET /api/events', () => {
    it('should return list of events', async () => {
      // Mock some events
      mockDatabase.events.set('event-1', {
        id: 'event-1',
        event_type: 'customer.created',
        created_at: new Date().toISOString(),
        data: { customer_id: 'customer-1' },
        processed: false
      });

      mockDatabase.events.set('event-2', {
        id: 'event-2',
        event_type: 'lead.auto_qualified',
        created_at: new Date().toISOString(),
        data: { lead_id: 'lead-1' },
        processed: true
      });

      const response = await request(app)
        .get('/api/events')
        .expect(200);

      expect(response.body.events).toHaveLength(2);
      expect(response.body.pagination).toHaveProperty('total', 2);
    });

    it('should filter events by event_type', async () => {
      const response = await request(app)
        .get('/api/events?event_type=customer.created')
        .expect(200);

      expect(response.body.events.every(e => e.event_type === 'customer.created')).toBe(true);
    });

    it('should filter events by processed status', async () => {
      const response = await request(app)
        .get('/api/events?processed=true')
        .expect(200);

      expect(response.body.events.every(e => e.processed === true)).toBe(true);
    });
  });

  describe('GET /api/events/types', () => {
    it('should return available event types', async () => {
      const response = await request(app)
        .get('/api/events/types')
        .expect(200);

      expect(response.body).toHaveProperty('event_types');
      expect(response.body).toHaveProperty('total_types');
      expect(response.body.total_types).toBeGreaterThan(0);
      expect(response.body.event_types).toHaveProperty('Parts Finder → CRM Events');
      expect(response.body.event_types).toHaveProperty('CRM → Parts Finder Events');
    });
  });

  describe('GET /api/events/stats', () => {
    it('should return event statistics', async () => {
      const response = await request(app)
        .get('/api/events/stats?period=24h')
        .expect(200);

      expect(response.body.stats).toHaveProperty('period');
      expect(response.body.stats).toHaveProperty('total_events');
      expect(response.body.stats).toHaveProperty('event_types');
      expect(response.body.stats).toHaveProperty('time_range');
    });
  });
});

describe('Health Check', () => {
  describe('GET /health', () => {
    it('should return health status', async () => {
      const response = await request(app)
        .get('/health')
        .expect(200);

      expect(response.body.status).toBe('healthy');
      expect(response.body).toHaveProperty('timestamp');
      expect(response.body).toHaveProperty('services');
      expect(response.body.services).toHaveProperty('database');
      expect(response.body.services).toHaveProperty('eventBus');
      expect(response.body.services).toHaveProperty('webhookDelivery');
    });
  });
});

describe('Dashboard', () => {
  describe('GET /dashboard', () => {
    it('should return dashboard data', async () => {
      const response = await request(app)
        .get('/dashboard')
        .expect(200);

      expect(response.body).toHaveProperty('overview');
      expect(response.body).toHaveProperty('lead_scoring');
      expect(response.body).toHaveProperty('sync_health');
      expect(response.body).toHaveProperty('recent_activity');
      expect(response.body.overview).toHaveProperty('total_webhooks');
      expect(response.body.overview).toHaveProperty('total_events');
      expect(response.body.overview).toHaveProperty('total_deliveries');
    });
  });
});

describe('Analytics', () => {
  describe('GET /analytics', () => {
    it('should return analytics data', async () => {
      const response = await request(app)
        .get('/analytics?period=24h')
        .expect(200);

      expect(response.body).toHaveProperty('period');
      expect(response.body).toHaveProperty('time_range');
      expect(response.body).toHaveProperty('metrics');
      expect(response.body.metrics).toHaveProperty('events');
      expect(response.body.metrics).toHaveProperty('deliveries');
    });
  });
});