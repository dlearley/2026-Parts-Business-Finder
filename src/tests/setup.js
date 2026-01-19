// Test setup configuration
process.env.NODE_ENV = 'test';
process.env.PORT = '0'; // Use random port for testing
process.env.JWT_SECRET = 'test-jwt-secret';
process.env.WEBHOOK_SECRET_KEY = 'test-webhook-secret';
process.env.WEBHOOK_ENCRYPTION_KEY = 'test-32-character-encryption-key';

// Setup global test environment
global.console = {
  ...console,
  // Uncomment to silence console.log during tests
  // log: jest.fn(),
  // warn: jest.fn(),
  // error: jest.fn(),
};

// Setup timeout for async tests
jest.setTimeout(30000);

// Mock external dependencies
jest.mock('winston', () => ({
  createLogger: jest.fn(() => ({
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn()
  })),
  format: {
    combine: jest.fn(),
    timestamp: jest.fn(),
    errors: jest.fn(),
    json: jest.fn(),
    simple: jest.fn()
  },
  transports: {
    File: jest.fn(),
    Console: jest.fn()
  }
}));

jest.mock('amqplib', () => ({
  connect: jest.fn(() => ({
    createChannel: jest.fn(() => ({
      assertExchange: jest.fn(),
      publish: jest.fn(),
      assertQueue: jest.fn(),
      bindQueue: jest.fn(),
      consume: jest.fn(),
      ack: jest.fn(),
      nack: jest.fn(),
      close: jest.fn()
    })),
    close: jest.fn(),
    on: jest.fn()
  }))
}));

jest.mock('axios', () => ({
  post: jest.fn(),
  get: jest.fn(),
  default: {
    post: jest.fn(),
    get: jest.fn()
  }
}));

// Setup database mocks
const mockDatabase = {
  webhooks: new Map(),
  events: new Map(),
  deliveries: new Map(),
  leads: new Map(),
  customers: new Map(),
  salesReps: new Map(),
  
  createWebhook: jest.fn().mockImplementation((data) => {
    const webhook = {
      id: 'webhook-' + Math.random().toString(36).substr(2, 9),
      customer_id: data.customer_id,
      url: data.url,
      secret: data.secret || 'test-secret',
      events: data.events || [],
      is_active: data.is_active !== false,
      rate_limit: data.rate_limit || 1000,
      timeout_ms: data.timeout_ms || 30000,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      last_used_at: null,
      success_count: 0,
      failure_count: 0,
      last_failure_at: null
    };
    mockDatabase.webhooks.set(webhook.id, webhook);
    return webhook;
  }),
  
  getWebhook: jest.fn().mockImplementation((id) => mockDatabase.webhooks.get(id)),
  getWebhooksByCustomer: jest.fn().mockImplementation((customerId) => 
    Array.from(mockDatabase.webhooks.values()).filter(w => w.customer_id === customerId)
  ),
  updateWebhook: jest.fn().mockImplementation((id, updates) => {
    const webhook = mockDatabase.webhooks.get(id);
    if (webhook) {
      const updated = { 
        ...webhook, 
        ...updates, 
        updated_at: new Date().toISOString() 
      };
      mockDatabase.webhooks.set(id, updated);
      return updated;
    }
    return null;
  }),
  deleteWebhook: jest.fn().mockImplementation((id) => mockDatabase.webhooks.delete(id)),
  
  storeEvent: jest.fn().mockImplementation((eventData) => {
    const event = {
      id: eventData.event_id,
      event_type: eventData.event_type,
      created_at: eventData.created_at,
      version: eventData.version || '1.0',
      data: eventData.data,
      processed: false,
      created_at_store: new Date().toISOString()
    };
    mockDatabase.events.set(event.id, event);
    return event;
  }),
  getEvent: jest.fn().mockImplementation((id) => mockDatabase.events.get(id)),
  markEventProcessed: jest.fn().mockImplementation((id) => {
    const event = mockDatabase.events.get(id);
    if (event) {
      event.processed = true;
      event.processed_at = new Date().toISOString();
      mockDatabase.events.set(id, event);
    }
  }),
  getUnprocessedEvents: jest.fn().mockImplementation(() => 
    Array.from(mockDatabase.events.values()).filter(e => !e.processed)
  ),
  
  storeDelivery: jest.fn().mockImplementation((deliveryData) => {
    const delivery = {
      id: 'delivery-' + Math.random().toString(36).substr(2, 9),
      webhook_id: deliveryData.webhook_id,
      event_id: deliveryData.event_id,
      event_type: deliveryData.event_type,
      payload: deliveryData.payload,
      status: deliveryData.status || 'pending',
      attempts: deliveryData.attempts || 0,
      last_attempt_at: deliveryData.last_attempt_at || new Date().toISOString(),
      response_status: deliveryData.response_status,
      response_body: deliveryData.response_body,
      error_message: deliveryData.error_message,
      created_at: new Date().toISOString()
    };
    mockDatabase.deliveries.set(delivery.id, delivery);
    return delivery;
  }),
  getDelivery: jest.fn().mockImplementation((id) => mockDatabase.deliveries.get(id)),
  getDeliveriesByWebhook: jest.fn().mockImplementation((webhookId, limit = 100) => 
    Array.from(mockDatabase.deliveries.values())
      .filter(d => d.webhook_id === webhookId)
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
      .slice(0, limit)
  ),
  updateDelivery: jest.fn().mockImplementation((id, updates) => {
    const delivery = mockDatabase.deliveries.get(id);
    if (delivery) {
      const updated = { 
        ...delivery, 
        ...updates, 
        last_attempt_at: new Date().toISOString() 
      };
      mockDatabase.deliveries.set(id, updated);
      return updated;
    }
    return null;
  }),
  
  createLead: jest.fn().mockImplementation((leadData) => {
    const lead = {
      id: 'lead-' + Math.random().toString(36).substr(2, 9),
      customer_id: leadData.customer_id,
      email: leadData.email,
      company: leadData.company,
      status: leadData.status || 'new',
      qualification_score: leadData.qualification_score || 0,
      search_pattern: leadData.search_pattern || {},
      assigned_to: leadData.assigned_to,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      converted_at: null,
      customer_id_created: null
    };
    mockDatabase.leads.set(lead.id, lead);
    return lead;
  }),
  getLead: jest.fn().mockImplementation((id) => mockDatabase.leads.get(id)),
  getLeadsByCustomer: jest.fn().mockImplementation((customerId) => 
    Array.from(mockDatabase.leads.values()).filter(l => l.customer_id === customerId)
  ),
  updateLead: jest.fn().mockImplementation((id, updates) => {
    const lead = mockDatabase.leads.get(id);
    if (lead) {
      const updated = { 
        ...lead, 
        ...updates, 
        updated_at: new Date().toISOString() 
      };
      mockDatabase.leads.set(id, updated);
      return updated;
    }
    return null;
  }),
  
  createCustomer: jest.fn().mockImplementation((customerData) => {
    const customer = {
      id: customerData.id || 'customer-' + Math.random().toString(36).substr(2, 9),
      email: customerData.email,
      company: customerData.company,
      search_behavior: customerData.search_behavior || {},
      crm_data: customerData.crm_data || {},
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };
    mockDatabase.customers.set(customer.id, customer);
    return customer;
  }),
  getCustomer: jest.fn().mockImplementation((id) => mockDatabase.customers.get(id)),
  updateCustomer: jest.fn().mockImplementation((id, updates) => {
    const customer = mockDatabase.customers.get(id);
    if (customer) {
      const updated = { 
        ...customer, 
        ...updates, 
        updated_at: new Date().toISOString() 
      };
      mockDatabase.customers.set(id, updated);
      return updated;
    }
    return null;
  }),
  
  createSalesRep: jest.fn().mockImplementation((repData) => {
    const rep = {
      id: repData.id || 'rep-' + Math.random().toString(36).substr(2, 9),
      name: repData.name,
      email: repData.email,
      territory: repData.territory || 'general',
      active: repData.active !== false,
      lead_count: repData.lead_count || 0,
      created_at: new Date().toISOString()
    };
    mockDatabase.salesReps.set(rep.id, rep);
    return rep;
  }),
  getSalesReps: jest.fn().mockImplementation(() => 
    Array.from(mockDatabase.salesReps.values()).filter(r => r.active)
  ),
  getSalesRep: jest.fn().mockImplementation((id) => mockDatabase.salesReps.get(id)),
  
  getDeliveryStats: jest.fn().mockImplementation((webhookId = null) => {
    let deliveries = Array.from(mockDatabase.deliveries.values());
    
    if (webhookId) {
      deliveries = deliveries.filter(d => d.webhook_id === webhookId);
    }

    const total = deliveries.length;
    const successful = deliveries.filter(d => d.status === 'success').length;
    const failed = deliveries.filter(d => d.status === 'failed').length;
    const pending = deliveries.filter(d => d.status === 'pending').length;

    return {
      total,
      successful,
      failed,
      pending,
      success_rate: total > 0 ? (successful / total * 100).toFixed(2) : 0
    };
  }),
  
  cleanupOldData: jest.fn().mockImplementation((daysToKeep = 30) => {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - daysToKeep);

    // Clean up old events
    for (const [id, event] of mockDatabase.events.entries()) {
      if (new Date(event.created_at) < cutoffDate) {
        mockDatabase.events.delete(id);
      }
    }

    // Clean up old deliveries
    for (const [id, delivery] of mockDatabase.deliveries.entries()) {
      if (new Date(delivery.created_at) < cutoffDate) {
        mockDatabase.deliveries.delete(id);
      }
    }
  })
};

// Export mock database for use in tests
module.exports = { mockDatabase };