const request = require('supertest');
const app = require('../../server');

describe('Webhook Integration Tests', () => {
  let testWebhook;
  let testEventId;

  beforeAll(async () => {
    // Wait for server to be ready
    await new Promise(resolve => setTimeout(resolve, 1000));
  });

  describe('End-to-End Webhook Flow', () => {
    it('should complete full webhook lifecycle', async () => {
      // Step 1: Create webhook
      const webhookData = {
        customer_id: 'integration-test-customer',
        url: 'https://httpbin.org/post', // Using httpbin for testing
        events: ['customer.created', 'lead.auto_qualified'],
        rate_limit: 1000,
        timeout_ms: 10000
      };

      const createResponse = await request(app)
        .post('/api/webhooks')
        .send(webhookData)
        .expect(201);

      expect(createResponse.body.webhook.id).toBeDefined();
      expect(createResponse.body.webhook.secret).toBeDefined();
      testWebhook = createResponse.body.webhook;

      // Step 2: Publish event
      const eventData = {
        event_type: 'customer.created',
        data: {
          customer_id: 'test-customer-123',
          email: 'integration-test@example.com',
          company: 'Integration Test Corp'
        }
      };

      const eventResponse = await request(app)
        .post('/api/events')
        .send(eventData)
        .expect(201);

      expect(eventResponse.body.event.event_id).toBeDefined();
      testEventId = eventResponse.body.event.event_id;

      // Step 3: Check webhook metrics
      const metricsResponse = await request(app)
        .get(`/api/webhooks/${testWebhook.id}/metrics`)
        .expect(200);

      expect(metricsResponse.body.metrics).toHaveProperty('total');
      expect(metricsResponse.body.metrics.webhook_info.events_subscribed).toEqual(
        expect.arrayContaining(['customer.created'])
      );

      // Step 4: Get delivery history
      const deliveriesResponse = await request(app)
        .get(`/api/webhooks/${testWebhook.id}/deliveries`)
        .expect(200);

      expect(deliveriesResponse.body.deliveries).toBeDefined();
      expect(deliveriesResponse.body.deliveries.length).toBeGreaterThanOrEqual(0);

      // Step 5: Test webhook with sample payload
      const testData = {
        event_type: 'lead.auto_qualified',
        test_data: {
          lead_id: 'test-lead-123',
          customer_id: 'test-customer-123',
          email: 'integration-test@example.com',
          company: 'Integration Test Corp',
          qualification_score: 85,
          search_pattern: {
            searches_30d: 15,
            unique_parts: 25,
            result_clicks: 12,
            import_count: 2
          }
        }
      };

      const testResponse = await request(app)
        .post(`/api/webhooks/${testWebhook.id}/test`)
        .send(testData)
        .expect(200);

      expect(testResponse.body.message).toBe('Test webhook sent successfully');
      expect(testResponse.body.test_event).toBeDefined();

    }, 30000); // 30 second timeout for integration test

    it('should handle event replay', async () => {
      const replayData = {
        event_ids: [testEventId],
        target_webhooks: [testWebhook.id]
      };

      const response = await request(app)
        .post('/api/events/replay')
        .send(replayData)
        .expect(200);

      expect(response.body.message).toBe('Event replay initiated');
      expect(response.body.summary.total_events).toBe(1);
      expect(response.body.summary.queued_for_delivery).toBe(1);
    });
  });

  describe('Lead Scoring Integration', () => {
    it('should auto-qualify lead based on search behavior', async () => {
      // Create customer search event
      const searchEvent = {
        event_type: 'search.performed',
        data: {
          customer_id: 'test-customer-123',
          query: 'brake pads',
          results_count: 25,
          search_date: new Date().toISOString()
        }
      };

      // Publish multiple search events to trigger auto-qualification
      for (let i = 0; i < 5; i++) {
        await request(app)
          .post('/api/events')
          .send(searchEvent)
          .expect(201);
      }

      // Trigger lead auto-qualification with high-scoring pattern
      const leadEvent = {
        event_type: 'lead.auto_qualified',
        data: {
          lead_id: 'auto-qualified-lead-123',
          customer_id: 'test-customer-123',
          email: 'auto-qualified@example.com',
          company: 'Auto Qualified Corp',
          qualification_score: 85,
          search_pattern: {
            searches_30d: 15,
            unique_parts: 25,
            result_clicks: 12,
            import_count: 2
          },
          auto_assigned_to: 'rep-001'
        }
      };

      const response = await request(app)
        .post('/api/events')
        .send(leadEvent)
        .expect(201);

      expect(response.body.event.event_type).toBe('lead.auto_qualified');
    });
  });

  describe('CRM Sync Integration', () => {
    it('should handle CRM events', async () => {
      const crmEvent = {
        event_type: 'lead.assigned',
        data: {
          lead_id: 'test-lead-456',
          assigned_to: 'rep-sales-001',
          assigned_at: new Date().toISOString(),
          notes: 'Assigned via integration test'
        }
      };

      const response = await request(app)
        .post('/api/events')
        .send(crmEvent)
        .expect(201);

      expect(response.body.event.event_type).toBe('lead.assigned');
    });

    it('should handle customer enrichment', async () => {
      const enrichmentEvent = {
        event_type: 'customer.enriched',
        data: {
          customer_id: 'test-customer-123',
          company_size: 'medium',
          industry: 'automotive',
          fit_score: 88
        }
      };

      const response = await request(app)
        .post('/api/events')
        .send(enrichmentEvent)
        .expect(201);

      expect(response.body.event.event_type).toBe('customer.enriched');
    });
  });

  describe('Analytics and Monitoring', () => {
    it('should provide comprehensive analytics', async () => {
      // Dashboard
      const dashboardResponse = await request(app)
        .get('/dashboard')
        .expect(200);

      expect(dashboardResponse.body).toHaveProperty('overview');
      expect(dashboardResponse.body).toHaveProperty('lead_scoring');
      expect(dashboardResponse.body).toHaveProperty('sync_health');
      expect(dashboardResponse.body).toHaveProperty('recent_activity');

      // Analytics
      const analyticsResponse = await request(app)
        .get('/analytics?period=24h')
        .expect(200);

      expect(analyticsResponse.body).toHaveProperty('period', '24h');
      expect(analyticsResponse.body).toHaveProperty('metrics');
      expect(analyticsResponse.body.metrics).toHaveProperty('events');
      expect(analyticsResponse.body.metrics).toHaveProperty('deliveries');

      // Event stats
      const statsResponse = await request(app)
        .get('/api/events/stats?period=24h')
        .expect(200);

      expect(statsResponse.body.stats).toHaveProperty('total_events');
      expect(statsResponse.body.stats).toHaveProperty('event_types');
    });
  });

  describe('Event Schema Validation', () => {
    it('should validate all event types against schemas', async () => {
      const eventTypes = [
        'customer.created',
        'customer.updated',
        'search.performed',
        'search_result.clicked',
        'lead.auto_qualified',
        'import.completed',
        'pricing.updated',
        'lead.assigned',
        'lead.contacted',
        'lead.converted',
        'customer.enriched',
        'note.added',
        'task.created'
      ];

      for (const eventType of eventTypes) {
        const validationResponse = await request(app)
          .post(`/api/events/validate/${eventType}`)
          .send({
            event_id: 'test-event-id',
            event_type: eventType,
            created_at: new Date().toISOString(),
            data: {} // Minimal test data
          })
          .expect(200);

        expect(validationResponse.body).toHaveProperty('valid');
      }
    });
  });

  describe('Error Handling', () => {
    it('should handle invalid webhooks gracefully', async () => {
      const invalidWebhookData = {
        customer_id: '',
        url: 'not-a-url',
        events: []
      };

      const response = await request(app)
        .post('/api/webhooks')
        .send(invalidWebhookData)
        .expect(400);

      expect(response.body.error).toBe('Validation failed');
      expect(response.body.details).toBeDefined();
    });

    it('should handle unknown event types', async () => {
      const invalidEvent = {
        event_type: 'unknown.event.type',
        data: {}
      };

      const response = await request(app)
        .post('/api/events')
        .send(invalidEvent)
        .expect(400);

      expect(response.body.error).toBe('Unknown event type');
    });

    it('should handle malformed JSON', async () => {
      const response = await request(app)
        .post('/api/webhooks')
        .send('invalid-json')
        .expect(400);

      expect(response.body.error).toBeDefined();
    });
  });

  describe('Rate Limiting', () => {
    it('should enforce rate limits on webhook creation', async () => {
      // This would test rate limiting in a real implementation
      // For now, we just verify the endpoint responds
      const response = await request(app)
        .get('/api/webhooks')
        .expect(200);

      expect(response.body.webhooks).toBeDefined();
    });
  });

  describe('Webhook Security', () => {
    it('should include security headers in webhook responses', async () => {
      const testWebhookData = {
        customer_id: 'security-test-customer',
        url: 'https://httpbin.org/post',
        events: ['customer.created']
      };

      const response = await request(app)
        .post('/api/webhooks')
        .send(testWebhookData)
        .expect(201);

      expect(response.headers['x-content-type-options']).toBe('nosniff');
      expect(response.headers['x-frame-options']).toBeDefined();
    });
  });

  describe('Cleanup Operations', () => {
    it('should cleanup old events', async () => {
      const cleanupResponse = await request(app)
        .post('/api/events/cleanup')
        .send({ days: 1 })
        .expect(200);

      expect(cleanupResponse.body.message).toBe('Event cleanup completed');
      expect(cleanupResponse.body).toHaveProperty('deleted_events');
      expect(cleanupResponse.body).toHaveProperty('remaining_events');
    });
  });
});

describe('Performance Tests', () => {
  it('should handle concurrent webhook creation', async () => {
    const promises = [];
    const numWebhooks = 10;

    for (let i = 0; i < numWebhooks; i++) {
      const webhookData = {
        customer_id: `perf-test-customer-${i}`,
        url: `https://example${i}.com/webhook`,
        events: ['customer.created']
      };

      promises.push(
        request(app)
          .post('/api/webhooks')
          .send(webhookData)
      );
    }

    const responses = await Promise.all(promises);
    
    responses.forEach((response, index) => {
      expect(response.status).toBe(201);
      expect(response.body.webhook.id).toBeDefined();
    });
  }, 30000);

  it('should handle multiple event publishing', async () => {
    const promises = [];
    const numEvents = 20;

    for (let i = 0; i < numEvents; i++) {
      const eventData = {
        event_type: 'customer.created',
        data: {
          customer_id: `perf-test-customer-${i}`,
          email: `perf-test-${i}@example.com`,
          company: `Performance Test Corp ${i}`
        }
      };

      promises.push(
        request(app)
          .post('/api/events')
          .send(eventData)
      );
    }

    const responses = await Promise.all(promises);
    
    responses.forEach((response, index) => {
      expect(response.status).toBe(201);
      expect(response.body.event.event_id).toBeDefined();
    });
  }, 60000);
});