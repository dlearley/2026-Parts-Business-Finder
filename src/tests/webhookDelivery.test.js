const WebhookDeliveryService = require('../services/webhookDelivery');
const { v4: uuidv4 } = require('uuid');

// Mock database
const mockDatabase = {
  webhooks: new Map(),
  deliveries: new Map(),
  events: new Map(),

  getWebhook: jest.fn().mockImplementation((id) => mockDatabase.webhooks.get(id)),
  getEvent: jest.fn().mockImplementation((id) => mockDatabase.events.get(id)),
  storeDelivery: jest.fn().mockImplementation((deliveryData) => {
    const delivery = {
      id: uuidv4(),
      ...deliveryData,
      created_at: new Date().toISOString()
    };
    mockDatabase.deliveries.set(delivery.id, delivery);
    return delivery;
  }),
  updateDelivery: jest.fn().mockImplementation((id, updates) => {
    const delivery = mockDatabase.deliveries.get(id);
    if (delivery) {
      const updated = { ...delivery, ...updates };
      mockDatabase.deliveries.set(id, updated);
      return updated;
    }
    return null;
  }),
  updateWebhook: jest.fn().mockImplementation((id, updates) => {
    const webhook = mockDatabase.webhooks.get(id);
    if (webhook) {
      const updated = { ...webhook, ...updates };
      mockDatabase.webhooks.set(id, updated);
      return updated;
    }
    return null;
  }),
  getDeliveriesByWebhook: jest.fn().mockImplementation((webhookId, limit) => 
    Array.from(mockDatabase.deliveries.values())
      .filter(d => d.webhook_id === webhookId)
      .slice(0, limit || 100)
  ),
  getDeliveryStats: jest.fn().mockImplementation(() => ({
    total: 100,
    successful: 95,
    failed: 5,
    pending: 0,
    success_rate: 95.0
  }))
};

describe('WebhookDeliveryService', () => {
  let deliveryService;

  beforeEach(() => {
    deliveryService = new WebhookDeliveryService(mockDatabase);
    jest.clearAllMocks();
  });

  describe('generateSignature', () => {
    it('should generate correct HMAC signature', () => {
      const payload = {
        id: 'webhook-123',
        event_id: 'event-456',
        event_type: 'customer.created',
        data: { customer_id: 'cust-789' }
      };
      const secret = 'test-secret';

      const signature = deliveryService.generateSignature(payload, secret);
      
      expect(signature).toMatch(/^sha256=[a-f0-9]{64}$/);
      expect(typeof signature).toBe('string');
    });
  });

  describe('generateIdempotencyKey', () => {
    it('should generate consistent idempotency key', () => {
      const webhookId = 'webhook-123';
      const eventId = 'event-456';

      const key1 = deliveryService.generateIdempotencyKey(webhookId, eventId);
      const key2 = deliveryService.generateIdempotencyKey(webhookId, eventId);

      expect(key1).toBe(key2);
      expect(key1).toHaveLength(64); // SHA-256 hex length
    });

    it('should generate different keys for different combinations', () => {
      const key1 = deliveryService.generateIdempotencyKey('webhook-123', 'event-456');
      const key2 = deliveryService.generateIdempotencyKey('webhook-123', 'event-789');
      const key3 = deliveryService.generateIdempotencyKey('webhook-999', 'event-456');

      expect(key1).not.toBe(key2);
      expect(key1).not.toBe(key3);
      expect(key2).not.toBe(key3);
    });
  });

  describe('isDuplicateDelivery', () => {
    it('should detect duplicate deliveries', () => {
      const webhookId = 'webhook-123';
      const eventId = 'event-456';

      // Mock existing successful delivery
      mockDatabase.getDeliveriesByWebhook.mockReturnValue([{
        id: 'delivery-1',
        idempotency_key: deliveryService.generateIdempotencyKey(webhookId, eventId),
        status: 'success'
      }]);

      const isDuplicate = deliveryService.isDuplicateDelivery(webhookId, eventId);
      expect(isDuplicate).toBe(true);
    });

    it('should not detect duplicates for new events', () => {
      const webhookId = 'webhook-123';
      const eventId = 'event-789';

      mockDatabase.getDeliveriesByWebhook.mockReturnValue([]);

      const isDuplicate = deliveryService.isDuplicateDelivery(webhookId, eventId);
      expect(isDuplicate).toBe(false);
    });
  });

  describe('getCircuitBreaker', () => {
    it('should create and return circuit breaker for webhook', () => {
      const webhookId = 'webhook-123';

      const circuitBreaker1 = deliveryService.getCircuitBreaker(webhookId);
      const circuitBreaker2 = deliveryService.getCircuitBreaker(webhookId);

      expect(circuitBreaker1).toBe(circuitBreaker2); // Should be the same instance
      expect(circuitBreaker1.getState()).toHaveProperty('state', 'CLOSED');
    });
  });

  describe('checkRateLimit', () => {
    it('should allow requests within rate limit', () => {
      const webhook = {
        id: 'webhook-123',
        rate_limit: 100
      };

      // Mock recent deliveries (50 within last hour)
      const now = new Date();
      const recentDeliveries = Array(50).fill(null).map((_, i) => ({
        created_at: new Date(now.getTime() - i * 60000).toISOString() // 1 minute apart
      }));

      mockDatabase.getDeliveriesByWebhook.mockReturnValue(recentDeliveries);

      const allowed = deliveryService.checkRateLimit(webhook, 'customer.created');
      expect(allowed).toBe(true);
    });

    it('should block requests exceeding rate limit', () => {
      const webhook = {
        id: 'webhook-123',
        rate_limit: 50
      };

      // Mock recent deliveries (60 within last hour)
      const now = new Date();
      const recentDeliveries = Array(60).fill(null).map((_, i) => ({
        created_at: new Date(now.getTime() - i * 60000).toISOString()
      }));

      mockDatabase.getDeliveriesByWebhook.mockReturnValue(recentDeliveries);

      const allowed = deliveryService.checkRateLimit(webhook, 'customer.created');
      expect(allowed).toBe(false);
    });
  });

  describe('queueWebhook', () => {
    it('should queue webhook for delivery', () => {
      const webhook = {
        id: 'webhook-123',
        url: 'https://example.com/webhook',
        events: ['customer.created'],
        is_active: true,
        secret: 'test-secret'
      };

      const event = {
        event_id: 'event-456',
        event_type: 'customer.created',
        data: { customer_id: 'cust-789' }
      };

      deliveryService.queueWebhook(webhook, event);

      expect(deliveryService.deliveryQueue).toHaveLength(1);
      expect(deliveryService.deliveryQueue[0]).toEqual({ webhook, event });
    });
  });

  describe('getDeliveryStats', () => {
    it('should return delivery statistics', () => {
      const stats = deliveryService.getDeliveryStats('webhook-123');
      
      expect(stats).toHaveProperty('total', 100);
      expect(stats).toHaveProperty('successful', 95);
      expect(stats).toHaveProperty('failed', 5);
      expect(stats).toHaveProperty('success_rate', '95.00');
    });
  });

  describe('getCircuitBreakerStatus', () => {
    it('should return circuit breaker status for all webhooks', () => {
      // Create some circuit breakers
      deliveryService.getCircuitBreaker('webhook-1');
      deliveryService.getCircuitBreaker('webhook-2');

      const status = deliveryService.getCircuitBreakerStatus();
      
      expect(status).toHaveProperty('webhook-1');
      expect(status).toHaveProperty('webhook-2');
      expect(status['webhook-1']).toHaveProperty('state', 'CLOSED');
      expect(status['webhook-2']).toHaveProperty('state', 'CLOSED');
    });

    it('should return empty object when no circuit breakers exist', () => {
      const status = deliveryService.getCircuitBreakerStatus();
      expect(status).toEqual({});
    });
  });
});