#!/usr/bin/env node

// Simple API test without external dependencies
const http = require('http');
const { spawn } = require('child_process');
const { v4: uuidv4 } = require('uuid');

// Test configuration
const BASE_URL = 'http://localhost:3000';
const TEST_TIMEOUT = 30000;

// HTTP request helper
function makeRequest(options, data = null) {
  return new Promise((resolve, reject) => {
    const req = http.request(options, (res) => {
      let body = '';
      res.on('data', chunk => body += chunk);
      res.on('end', () => {
        try {
          const jsonBody = JSON.parse(body);
          resolve({ statusCode: res.statusCode, data: jsonBody, headers: res.headers });
        } catch (e) {
          resolve({ statusCode: res.statusCode, data: body, headers: res.headers });
        }
      });
    });

    req.on('error', reject);

    if (data) {
      req.write(JSON.stringify(data));
    }
    req.end();
  });
}

// Test cases
const tests = [
  {
    name: 'Health Check',
    method: 'GET',
    path: '/health',
    expectedStatus: 200,
    validate: (response) => {
      return response.data.status === 'healthy' && 
             response.data.services && 
             Object.keys(response.data.services).length > 0;
    }
  },
  {
    name: 'Create Webhook',
    method: 'POST',
    path: '/api/webhooks',
    data: {
      customer_id: 'test-customer-api',
      url: 'https://example.com/webhook',
      events: ['customer.created', 'lead.auto_qualified'],
      rate_limit: 1000,
      timeout_ms: 10000
    },
    expectedStatus: 201,
    validate: (response) => {
      return response.data.webhook && 
             response.data.webhook.id && 
             response.data.webhook.secret;
    },
    saveResult: 'webhookId'
  },
  {
    name: 'Get Webhooks',
    method: 'GET',
    path: '/api/webhooks',
    expectedStatus: 200,
    validate: (response) => {
      return Array.isArray(response.data.webhooks);
    }
  },
  {
    name: 'Publish Event',
    method: 'POST',
    path: '/api/events',
    data: {
      event_type: 'customer.created',
      data: {
        customer_id: 'test-customer-api',
        email: 'test@example.com',
        company: 'Test Company'
      }
    },
    expectedStatus: 201,
    validate: (response) => {
      return response.data.event && 
             response.data.event.event_id && 
             response.data.event.event_type === 'customer.created';
    },
    saveResult: 'eventId'
  },
  {
    name: 'Get Events',
    method: 'GET',
    path: '/api/events',
    expectedStatus: 200,
    validate: (response) => {
      return Array.isArray(response.data.events);
    }
  },
  {
    name: 'Dashboard',
    method: 'GET',
    path: '/dashboard',
    expectedStatus: 200,
    validate: (response) => {
      return response.data.overview && 
             response.data.lead_scoring && 
             response.data.sync_health;
    }
  },
  {
    name: 'Analytics',
    method: 'GET',
    path: '/analytics?period=24h',
    expectedStatus: 200,
    validate: (response) => {
      return response.data.metrics && 
             response.data.metrics.events && 
             response.data.metrics.deliveries;
    }
  },
  {
    name: 'Test Webhook',
    method: 'POST',
    path: (context) => `/api/webhooks/${context.webhookId}/test`,
    data: {
      event_type: 'customer.created',
      test_data: {
        customer_id: 'test-customer-webhook',
        email: 'webhook-test@example.com',
        company: 'Webhook Test Corp'
      }
    },
    expectedStatus: 200,
    validate: (response) => {
      return response.data.message === 'Test webhook sent successfully' &&
             response.data.test_event &&
             response.data.delivery_id;
    }
  }
];

// Test runner
async function runTests() {
  console.log('🚀 Starting Webhook Service API Tests');
  console.log('=====================================');

  let server;
  let testContext = {};
  let passed = 0;
  let failed = 0;

  try {
    // Start server
    console.log('\\n📡 Starting webhook service...');
    server = spawn('node', ['server.js'], {
      env: { ...process.env, NODE_ENV: 'test', PORT: '3000' },
      stdio: ['ignore', 'pipe', 'pipe']
    });

    // Wait for server to start
    console.log('⏳ Waiting for server to be ready...');
    await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        reject(new Error('Server startup timeout'));
      }, 15000);

      const checkServer = setInterval(() => {
        const options = {
          hostname: 'localhost',
          port: 3000,
          path: '/health',
          method: 'GET',
          timeout: 5000
        };

        const req = http.request(options, (res) => {
          if (res.statusCode === 200) {
            clearTimeout(timeout);
            clearInterval(checkServer);
            resolve();
          }
        });

        req.on('error', () => {}); // Ignore connection errors during startup
        req.end();
      }, 1000);
    });

    console.log('✅ Server is ready!\\n');

    // Run tests
    for (const test of tests) {
      console.log(`🧪 Running: ${test.name}`);

      try {
        const path = typeof test.path === 'function' ? test.path(testContext) : test.path;
        const options = {
          hostname: 'localhost',
          port: 3000,
          path: path,
          method: test.method,
          headers: {
            'Content-Type': 'application/json'
          }
        };

        const response = await makeRequest(options, test.data);

        // Check status code
        if (response.statusCode !== test.expectedStatus) {
          throw new Error(`Expected status ${test.expectedStatus}, got ${response.statusCode}`);
        }

        // Validate response
        if (test.validate && !test.validate(response)) {
          throw new Error('Response validation failed');
        }

        // Save result for later tests
        if (test.saveResult) {
          testContext[test.saveResult] = response.data[test.saveResult] || response.data.webhook?.id || response.data.event?.event_id;
        }

        console.log(`   ✅ ${test.name} - PASSED`);
        passed++;

      } catch (error) {
        console.log(`   ❌ ${test.name} - FAILED: ${error.message}`);
        failed++;
      }
    }

    console.log('\\n📊 Test Results');
    console.log('===============');
    console.log(`✅ Passed: ${passed}`);
    console.log(`❌ Failed: ${failed}`);
    console.log(`📈 Success Rate: ${((passed / (passed + failed)) * 100).toFixed(1)}%`);

    if (failed === 0) {
      console.log('\\n🎉 All tests passed! Webhook service is working correctly.');
      process.exit(0);
    } else {
      console.log('\\n💥 Some tests failed. Check the output above for details.');
      process.exit(1);
    }

  } catch (error) {
    console.error('💥 Test execution failed:', error.message);
    process.exit(1);
  } finally {
    if (server) {
      server.kill();
      console.log('\\n🔄 Server stopped');
    }
  }
}

// Run tests
runTests();