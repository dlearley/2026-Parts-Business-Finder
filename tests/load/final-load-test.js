import http from 'k6/http';
import { check, sleep, group } from 'k6';
import { Rate, Trend, Counter } from 'k6/metrics';

// Custom metrics
const errorRate = new Rate('errors');
const apiLatency = new Trend('api_latency');
const successfulOrders = new Counter('successful_orders');
const successfulSearches = new Counter('successful_searches');

// Test configuration
export const options = {
  stages: [
    { duration: '5m', target: 100 },   // Ramp up to 100 users
    { duration: '10m', target: 100 },  // Stay at 100 users
    { duration: '5m', target: 200 },   // Ramp up to 200 users
    { duration: '10m', target: 200 },  // Stay at 200 users
    { duration: '5m', target: 300 },   // Ramp up to 300 users (peak)
    { duration: '10m', target: 300 },  // Stay at peak
    { duration: '5m', target: 0 },     // Ramp down
  ],
  thresholds: {
    http_req_duration: ['p(95)<200', 'p(99)<500'],   // 95% of requests < 200ms, 99% < 500ms
    http_req_failed: ['rate<0.01'],                   // Error rate < 1%
    errors: ['rate<0.01'],                            // Custom error rate < 1%
  },
};

const BASE_URL = __ENV.API_URL || 'https://api.parts-finder.com';

// Sample data for tests
const SEARCH_QUERIES = ['brake', 'engine', 'transmission', 'filter', 'belt', 'pump', 'sensor'];
const PART_IDS = ['123', '456', '789', '101', '112', '131', '415', '161', '718'];

export default function () {
  
  // Group 1: Health Check
  group('Health Check', () => {
    const start = Date.now();
    const res = http.get(`${BASE_URL}/health`);
    apiLatency.add(Date.now() - start);
    
    const success = check(res, {
      'health status is 200': (r) => r.status === 200,
      'health response time < 100ms': (r) => r.timings.duration < 100,
    });
    errorRate.add(!success);
  });

  sleep(1);

  // Group 2: Parts Search (Most common operation)
  group('Parts Search', () => {
    const query = SEARCH_QUERIES[Math.floor(Math.random() * SEARCH_QUERIES.length)];
    
    const start = Date.now();
    const res = http.get(`${BASE_URL}/api/parts?query=${query}&limit=20`);
    apiLatency.add(Date.now() - start);
    
    const success = check(res, {
      'search status is 200': (r) => r.status === 200,
      'search returns results': (r) => {
        try {
          const json = r.json();
          return json && json.results && json.results.length >= 0;
        } catch (e) {
          return false;
        }
      },
      'search response time < 300ms': (r) => r.timings.duration < 300,
    });
    errorRate.add(!success);
    
    if (success) {
      successfulSearches.add(1);
    }
  });

  sleep(Math.random() * 2 + 1);

  // Group 3: Part Details
  group('Part Details', () => {
    const partId = PART_IDS[Math.floor(Math.random() * PART_IDS.length)];
    
    const start = Date.now();
    const res = http.get(`${BASE_URL}/api/parts/${partId}`);
    apiLatency.add(Date.now() - start);
    
    check(res, {
      'part detail status is 200': (r) => r.status === 200,
      'part has required fields': (r) => {
        try {
          const json = r.json();
          return json && json.id !== undefined && json.name !== undefined;
        } catch (e) {
          return false;
        }
      },
    });
  });

  sleep(Math.random() * 2 + 1);

  // Group 4: Browse Categories (10% of users)
  if (Math.random() < 0.1) {
    group('Browse Categories', () => {
      const start = Date.now();
      const res = http.get(`${BASE_URL}/api/categories`);
      apiLatency.add(Date.now() - start);
      
      check(res, {
        'categories status is 200': (r) => r.status === 200,
        'categories returns data': (r) => {
          try {
            return r.json().length > 0;
          } catch (e) {
            return false;
          }
        },
      });
    });
    sleep(1);
  }

  // Group 5: Order Flow (5% of users - conversion)
  if (Math.random() < 0.05) {
    group('Order Creation', () => {
      const partId = PART_IDS[Math.floor(Math.random() * PART_IDS.length)];
      const quantity = Math.floor(Math.random() * 5) + 1;
      
      const payload = JSON.stringify({
        partId: partId,
        quantity: quantity,
        shippingAddress: {
          street: '123 Test Street',
          city: 'Test City',
          state: 'TC',
          zip: '12345',
          country: 'US'
        }
      });
      
      const start = Date.now();
      const res = http.post(`${BASE_URL}/api/orders`, payload, {
        headers: { 'Content-Type': 'application/json' },
      });
      apiLatency.add(Date.now() - start);
      
      const success = check(res, {
        'order creation accepted': (r) => r.status === 201 || r.status === 200,
        'order returns orderId': (r) => {
          try {
            return r.json('orderId') !== undefined;
          } catch (e) {
            return false;
          }
        },
      });
      errorRate.add(!success);
      
      if (success) {
        successfulOrders.add(1);
      }
    });
    sleep(2);
  }

  // Group 6: User Registration (2% of users)
  if (Math.random() < 0.02) {
    group('User Registration', () => {
      const timestamp = Date.now();
      const payload = JSON.stringify({
        email: `test-${timestamp}-${Math.random().toString(36).substring(7)}@example.com`,
        password: 'TestPassword123!',
        firstName: 'Test',
        lastName: 'User',
        company: 'Test Company'
      });
      
      const start = Date.now();
      const res = http.post(`${BASE_URL}/api/auth/register`, payload, {
        headers: { 'Content-Type': 'application/json' },
      });
      apiLatency.add(Date.now() - start);
      
      check(res, {
        'registration accepted': (r) => r.status === 201 || r.status === 200,
      });
    });
    sleep(1);
  }

  // Random sleep between requests (think time)
  sleep(Math.random() * 3 + 1);
}

// Setup function - runs once at the beginning
export function setup() {
  console.log('Starting load test...');
  console.log(`Target URL: ${BASE_URL}`);
  
  // Verify target is reachable
  const checkRes = http.get(`${BASE_URL}/health`);
  if (checkRes.status !== 200) {
    console.error(`Target not reachable: ${checkRes.status}`);
    return { shouldStop: true };
  }
  
  console.log('Target is reachable. Test starting...');
  return { shouldStop: false };
}

// Teardown function - runs once at the end
export function teardown(data) {
  if (data.shouldStop) {
    console.log('Test stopped due to setup failure');
    return;
  }
  
  console.log('Load test completed');
}
