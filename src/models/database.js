const { v4: uuidv4 } = require('uuid');

class InMemoryDatabase {
  constructor() {
    this.webhooks = new Map();
    this.events = new Map();
    this.deliveries = new Map();
    this.leads = new Map();
    this.customers = new Map();
    this.salesReps = new Map();
  }

  // Webhook operations
  createWebhook(webhookData) {
    const webhook = {
      id: uuidv4(),
      customer_id: webhookData.customer_id,
      url: webhookData.url,
      secret: webhookData.secret,
      events: webhookData.events || [],
      is_active: webhookData.is_active !== false,
      rate_limit: webhookData.rate_limit || 1000,
      timeout_ms: webhookData.timeout_ms || 30000,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      last_used_at: null,
      success_count: 0,
      failure_count: 0,
      last_failure_at: null
    };
    
    this.webhooks.set(webhook.id, webhook);
    return webhook;
  }

  getWebhook(id) {
    return this.webhooks.get(id);
  }

  getWebhooksByCustomer(customerId) {
    return Array.from(this.webhooks.values()).filter(w => w.customer_id === customerId);
  }

  updateWebhook(id, updates) {
    const webhook = this.webhooks.get(id);
    if (!webhook) return null;

    const updated = {
      ...webhook,
      ...updates,
      updated_at: new Date().toISOString()
    };

    this.webhooks.set(id, updated);
    return updated;
  }

  deleteWebhook(id) {
    return this.webhooks.delete(id);
  }

  // Event operations
  storeEvent(eventData) {
    const event = {
      id: eventData.event_id,
      event_type: eventData.event_type,
      created_at: eventData.created_at,
      version: eventData.version || '1.0',
      data: eventData.data,
      processed: false,
      created_at_store: new Date().toISOString()
    };

    this.events.set(event.id, event);
    return event;
  }

  getEvent(id) {
    return this.events.get(id);
  }

  markEventProcessed(id) {
    const event = this.events.get(id);
    if (event) {
      event.processed = true;
      event.processed_at = new Date().toISOString();
      this.events.set(id, event);
    }
  }

  getUnprocessedEvents() {
    return Array.from(this.events.values()).filter(e => !e.processed);
  }

  // Delivery operations
  storeDelivery(deliveryData) {
    const delivery = {
      id: deliveryData.id || uuidv4(),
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

    this.deliveries.set(delivery.id, delivery);
    return delivery;
  }

  getDelivery(id) {
    return this.deliveries.get(id);
  }

  getDeliveriesByWebhook(webhookId, limit = 100) {
    return Array.from(this.deliveries.values())
      .filter(d => d.webhook_id === webhookId)
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
      .slice(0, limit);
  }

  updateDelivery(id, updates) {
    const delivery = this.deliveries.get(id);
    if (!delivery) return null;

    const updated = {
      ...delivery,
      ...updates,
      last_attempt_at: new Date().toISOString()
    };

    this.deliveries.set(id, updated);
    return updated;
  }

  // Lead operations
  createLead(leadData) {
    const lead = {
      id: leadData.id || uuidv4(),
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

    this.leads.set(lead.id, lead);
    return lead;
  }

  getLead(id) {
    return this.leads.get(id);
  }

  getLeadsByCustomer(customerId) {
    return Array.from(this.leads.values()).filter(l => l.customer_id === customerId);
  }

  updateLead(id, updates) {
    const lead = this.leads.get(id);
    if (!lead) return null;

    const updated = {
      ...lead,
      ...updates,
      updated_at: new Date().toISOString()
    };

    this.leads.set(id, updated);
    return updated;
  }

  // Customer operations
  createCustomer(customerData) {
    const customer = {
      id: customerData.id || uuidv4(),
      email: customerData.email,
      company: customerData.company,
      search_behavior: customerData.search_behavior || {},
      crm_data: customerData.crm_data || {},
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };

    this.customers.set(customer.id, customer);
    return customer;
  }

  getCustomer(id) {
    return this.customers.get(id);
  }

  updateCustomer(id, updates) {
    const customer = this.customers.get(id);
    if (!customer) return null;

    const updated = {
      ...customer,
      ...updates,
      updated_at: new Date().toISOString()
    };

    this.customers.set(id, updated);
    return updated;
  }

  // Sales Rep operations
  createSalesRep(repData) {
    const rep = {
      id: repData.id || uuidv4(),
      name: repData.name,
      email: repData.email,
      territory: repData.territory || 'general',
      active: repData.active !== false,
      lead_count: repData.lead_count || 0,
      created_at: new Date().toISOString()
    };

    this.salesReps.set(rep.id, rep);
    return rep;
  }

  getSalesReps() {
    return Array.from(this.salesReps.values()).filter(r => r.active);
  }

  getSalesRep(id) {
    return this.salesReps.get(id);
  }

  // Analytics operations
  getDeliveryStats(webhookId = null) {
    let deliveries = Array.from(this.deliveries.values());
    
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
  }

  // Cleanup operations
  cleanupOldData(daysToKeep = 30) {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - daysToKeep);

    // Clean up old events
    for (const [id, event] of this.events.entries()) {
      if (new Date(event.created_at) < cutoffDate) {
        this.events.delete(id);
      }
    }

    // Clean up old deliveries
    for (const [id, delivery] of this.deliveries.entries()) {
      if (new Date(delivery.created_at) < cutoffDate) {
        this.deliveries.delete(id);
      }
    }
  }
}

module.exports = InMemoryDatabase;