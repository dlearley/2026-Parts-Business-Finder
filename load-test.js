const axios = require('axios');
const { v4: uuidv4 } = require('uuid');

class LoadTestRunner {
  constructor(baseUrl = 'http://localhost:3000') {
    this.baseUrl = baseUrl;
    this.results = {
      webhook: { created: 0, failed: 0 },
      events: { published: 0, failed: 0 },
      deliveries: { successful: 0, failed: 0 },
      timing: {
        webhookCreation: [],
        eventPublishing: [],
        webhookDelivery: []
      }
    };
  }

  async createWebhook(customerId, url, events) {
    const startTime = Date.now();
    try {
      const response = await axios.post(`${this.baseUrl}/api/webhooks`, {
        customer_id: customerId,
        url: url,
        events: events,
        rate_limit: 1000,
        timeout_ms: 30000
      });
      
      this.results.timing.webhookCreation.push(Date.now() - startTime);
      this.results.webhook.created++;
      return response.data.webhook;
    } catch (error) {
      this.results.webhook.failed++;
      console.error('Failed to create webhook:', error.message);
      throw error;
    }
  }

  async publishEvent(eventType, data) {
    const startTime = Date.now();
    try {
      const response = await axios.post(`${this.baseUrl}/api/events`, {
        event_type: eventType,
        data: data
      });
      
      this.results.timing.eventPublishing.push(Date.now() - startTime);
      this.results.events.published++;
      return response.data.event;
    } catch (error) {
      this.results.events.failed++;
      console.error('Failed to publish event:', error.message);
      throw error;
    }
  }

  async testWebhook(webhookId, eventType, testData) {
    const startTime = Date.now();
    try {
      const response = await axios.post(`${this.baseUrl}/api/webhooks/${webhookId}/test`, {
        event_type: eventType,
        test_data: testData
      });
      
      this.results.timing.webhookDelivery.push(Date.now() - startTime);
      return response.data;
    } catch (error) {
      console.error('Failed to test webhook:', error.message);
      throw error;
    }
  }

  async getWebhookMetrics(webhookId) {
    try {
      const response = await axios.get(`${this.baseUrl}/api/webhooks/${webhookId}/metrics`);
      return response.data.metrics;
    } catch (error) {
      console.error('Failed to get webhook metrics:', error.message);
      throw error;
    }
  }

  async runWebhookLoadTest(options = {}) {
    const {
      numWebhooks = 100,
      eventsPerWebhook = 10,
      concurrentRequests = 10
    } = options;

    console.log(`Starting load test: ${numWebhooks} webhooks, ${eventsPerWebhook} events each`);
    console.log(`Concurrent requests: ${concurrentRequests}`);
    console.log('='.repeat(50));

    // Create webhooks concurrently
    console.log('Creating webhooks...');
    const webhookPromises = [];
    for (let i = 0; i < numWebhooks; i++) {
      const promise = this.createWebhook(
        `load-test-customer-${i}`,
        `https://example${i}.com/webhook`,
        ['customer.created', 'lead.auto_qualified']
      );
      webhookPromises.push(promise);
    }

    const webhooks = await Promise.allSettled(webhookPromises);
    const successfulWebhooks = webhooks
      .filter(result => result.status === 'fulfilled')
      .map(result => result.value);

    console.log(`Created ${successfulWebhooks.length} webhooks successfully`);
    console.log(`Failed to create ${webhooks.length - successfulWebhooks.length} webhooks`);

    // Publish events concurrently
    console.log('\\nPublishing events...');
    const eventPromises = [];
    for (const webhook of successfulWebhooks) {
      for (let i = 0; i < eventsPerWebhook; i++) {
        const eventData = {
          customer_id: `customer-${webhook.customer_id.split('-').pop()}-${i}`,
          email: `customer${i}@example.com`,
          company: `Load Test Company ${i}`
        };

        const promise = this.publishEvent('customer.created', eventData);
        eventPromises.push(promise);
      }
    }

    const events = await Promise.allSettled(eventPromises);
    const successfulEvents = events.filter(result => result.status === 'fulfilled');

    console.log(`Published ${successfulEvents.length} events successfully`);
    console.log(`Failed to publish ${events.length - successfulEvents.length} events`);

    // Test webhooks
    console.log('\\nTesting webhooks...');
    const testPromises = [];
    for (const webhook of successfulWebhooks.slice(0, Math.min(10, successfulWebhooks.length))) {
      const testData = {
        customer_id: `test-customer-${webhook.id}`,
        email: 'test@example.com',
        company: 'Test Company'
      };

      const promise = this.testWebhook(webhook.id, 'customer.created', testData);
      testPromises.push(promise);
    }

    const tests = await Promise.allSettled(testPromises);
    const successfulTests = tests.filter(result => result.status === 'fulfilled');

    console.log(`Tested ${successfulTests.length} webhooks successfully`);

    // Wait a bit for deliveries to process
    console.log('\\nWaiting for webhook deliveries to process...');
    await new Promise(resolve => setTimeout(resolve, 5000));

    // Get metrics for sample webhooks
    console.log('\\nRetrieving webhook metrics...');
    const metricsPromises = successfulWebhooks
      .slice(0, Math.min(5, successfulWebhooks.length))
      .map(webhook => this.getWebhookMetrics(webhook.id));

    const metrics = await Promise.allSettled(metricsPromises);
    const successfulMetrics = metrics
      .filter(result => result.status === 'fulfilled')
      .map(result => result.value);

    // Print results
    this.printResults();
    
    return this.results;
  }

  printResults() {
    console.log('\\n' + '='.repeat(50));
    console.log('LOAD TEST RESULTS');
    console.log('='.repeat(50));

    // Webhook creation results
    const webhookSuccess = (this.results.webhook.created / (this.results.webhook.created + this.results.webhook.failed)) * 100;
    console.log(`\\nWebhook Creation:`);
    console.log(`  Successful: ${this.results.webhook.created}`);
    console.log(`  Failed: ${this.results.webhook.failed}`);
    console.log(`  Success Rate: ${webhookSuccess.toFixed(2)}%`);
    
    if (this.results.timing.webhookCreation.length > 0) {
      const avgCreationTime = this.results.timing.webhookCreation.reduce((a, b) => a + b, 0) / this.results.timing.webhookCreation.length;
      console.log(`  Average Creation Time: ${avgCreationTime.toFixed(2)}ms`);
    }

    // Event publishing results
    const eventSuccess = (this.results.events.published / (this.results.events.published + this.results.events.failed)) * 100;
    console.log(`\\nEvent Publishing:`);
    console.log(`  Successful: ${this.results.events.published}`);
    console.log(`  Failed: ${this.results.events.failed}`);
    console.log(`  Success Rate: ${eventSuccess.toFixed(2)}%`);
    
    if (this.results.timing.eventPublishing.length > 0) {
      const avgPublishTime = this.results.timing.eventPublishing.reduce((a, b) => a + b, 0) / this.results.timing.eventPublishing.length;
      console.log(`  Average Publishing Time: ${avgPublishTime.toFixed(2)}ms`);
    }

    // Performance targets
    console.log(`\\nPerformance Targets:`);
    console.log(`  Webhook Creation < 1s: ${this.results.timing.webhookCreation.every(t => t < 1000) ? '✓' : '✗'}`);
    console.log(`  Event Publishing < 500ms: ${this.results.timing.eventPublishing.every(t => t < 500) ? '✓' : '✗'}`);
    
    // Calculate throughput
    const totalOperations = this.results.webhook.created + this.results.events.published;
    const totalTime = Math.max(...[
      ...this.results.timing.webhookCreation,
      ...this.results.timing.eventPublishing
    ]);
    
    if (totalTime > 0) {
      const throughput = (totalOperations / totalTime) * 1000; // operations per second
      console.log(`  Throughput: ${throughput.toFixed(2)} ops/sec`);
    }

    console.log('='.repeat(50));
  }

  async runStressTest(options = {}) {
    const {
      duration = 60000, // 1 minute
      webhookCreationRate = 10, // webhooks per second
      eventPublishingRate = 50 // events per second
    } = options;

    console.log(`Starting stress test for ${duration / 1000} seconds`);
    console.log(`Webhook creation rate: ${webhookCreationRate}/sec`);
    console.log(`Event publishing rate: ${eventPublishingRate}/sec`);
    console.log('='.repeat(50));

    const startTime = Date.now();
    const endTime = startTime + duration;

    let webhookCount = 0;
    let eventCount = 0;

    const interval = setInterval(async () => {
      const now = Date.now();
      if (now >= endTime) {
        clearInterval(interval);
        return;
      }

      // Create webhooks
      const webhookPromises = [];
      for (let i = 0; i < webhookCreationRate / 2; i++) { // Every 500ms
        const promise = this.createWebhook(
          `stress-test-customer-${Date.now()}-${i}`,
          `https://stress-test${i}.com/webhook`,
          ['customer.created']
        );
        webhookPromises.push(promise);
      }

      try {
        const results = await Promise.allSettled(webhookPromises);
        webhookCount += results.filter(r => r.status === 'fulfilled').length;
      } catch (error) {
        console.error('Webhook creation error:', error.message);
      }

      // Publish events
      const eventPromises = [];
      for (let i = 0; i < eventPublishingRate / 2; i++) { // Every 500ms
        const promise = this.publishEvent('customer.created', {
          customer_id: `stress-customer-${Date.now()}-${i}`,
          email: `stress${i}@example.com`,
          company: 'Stress Test Corp'
        });
        eventPromises.push(promise);
      }

      try {
        const results = await Promise.allSettled(eventPromises);
        eventCount += results.filter(r => r.status === 'fulfilled').length;
      } catch (error) {
        console.error('Event publishing error:', error.message);
      }

      // Progress update
      const elapsed = now - startTime;
      const progress = ((now - startTime) / duration * 100).toFixed(1);
      process.stdout.write(`\\rProgress: ${progress}% | Webhooks: ${webhookCount} | Events: ${eventCount}`);

    }, 500); // Update every 500ms

    // Wait for test to complete
    await new Promise(resolve => setTimeout(resolve, duration + 1000));

    console.log('\\n\\nStress test completed');
    console.log(`Total webhooks created: ${webhookCount}`);
    console.log(`Total events published: ${eventCount}`);
    console.log(`Average webhook rate: ${(webhookCount / (duration / 1000)).toFixed(2)}/sec`);
    console.log(`Average event rate: ${(eventCount / (duration / 1000)).toFixed(2)}/sec`);
  }
}

// CLI interface
async function main() {
  const args = process.argv.slice(2);
  const command = args[0];
  const baseUrl = process.env.WEBHOOK_SERVICE_URL || 'http://localhost:3000';

  const loadTest = new LoadTestRunner(baseUrl);

  try {
    switch (command) {
      case 'load':
        await loadTest.runWebhookLoadTest({
          numWebhooks: parseInt(args[1]) || 100,
          eventsPerWebhook: parseInt(args[2]) || 10,
          concurrentRequests: parseInt(args[3]) || 10
        });
        break;

      case 'stress':
        await loadTest.runStressTest({
          duration: parseInt(args[1]) * 1000 || 60000, // seconds to ms
          webhookCreationRate: parseInt(args[2]) || 10,
          eventPublishingRate: parseInt(args[3]) || 50
        });
        break;

      case 'health':
        console.log('Checking service health...');
        const response = await axios.get(`${baseUrl}/health`);
        console.log('Service is healthy:', response.data.status);
        break;

      default:
        console.log('Usage:');
        console.log('  node load-test.js load [webhooks] [events_per_webhook] [concurrent_requests]');
        console.log('  node load-test.js stress [duration_seconds] [webhook_rate] [event_rate]');
        console.log('  node load-test.js health');
        console.log('\\nExamples:');
        console.log('  node load-test.js load 50 5 5');
        console.log('  node load-test.js stress 60 20 100');
        console.log('  node load-test.js health');
        break;
    }
  } catch (error) {
    console.error('Load test failed:', error.message);
    process.exit(1);
  }
}

// Run if called directly
if (require.main === module) {
  main();
}

module.exports = LoadTestRunner;