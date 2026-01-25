import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate, Trend, Counter } from 'k6/metrics';

const errorRate = new Rate('errors');
const responseTime = new Trend('response_time');
const requestCount = new Counter('requests');

export const options = {
  stages: [
    { duration: '5m', target: 50 },    // Normal traffic
    { duration: '2m', target: 50 },    // Hold normal
    { duration: '30s', target: 2500 }, // SPIKE: 50x normal load
    { duration: '2m', target: 2500 },  // Hold at spike
    { duration: '5m', target: 50 },    // Recovery back to normal
    { duration: '5m', target: 50 },    // Hold normal (observe recovery)
    { duration: '2m', target: 0 },     // Ramp down
  ],
  thresholds: {
    http_req_duration: ['p(95)<2000'], // More lenient during spike
    errors: ['rate<0.3'], // Allow some errors during spike
  },
};

const BASE_URL = __ENV.BASE_URL || 'http://localhost:8080';

export function setup() {
  console.log('Starting traffic spike test');
  console.log('Purpose: Test system response to sudden traffic spikes (10-50x normal)');
  console.log('Target: 50x normal traffic (2500 concurrent users)');
  console.log(`Target URL: ${BASE_URL}`);
}

export default function () {
  // Focus on read operations during spike (most traffic pattern)
  const op = Math.random();
  if (op < 0.6) {
    browseParts();
  } else if (op < 0.85) {
    searchParts();
  } else if (op < 0.95) {
    viewPartDetails();
  } else {
    submitQuote(); // Limited writes during spike
  }

  // Very short think time during spike
  sleep(Math.random() * 0.5 + 0.1);
}

function browseParts() {
  const res = http.get(`${BASE_URL}/api/v1/parts?page=${Math.floor(Math.random() * 20) + 1}`, {
    tags: { name: 'browseParts' },
  });

  const success = check(res, {
    'browse status is 200 or 503': (r) => r.status === 200 || r.status === 503,
    'not timeout': (r) => r.status !== 0,
  });

  responseTime.add(res.timings.duration);
  requestCount.add(1);

  if (res.status === 503) {
    console.log('Service unavailable - circuit breaker active (expected during spike)');
  } else if (res.status === 429) {
    console.log('Rate limiting active (expected during spike)');
  }

  if (!success && res.status !== 503 && res.status !== 429) {
    errorRate.add(1);
  }
}

function searchParts() {
  const query = ['engine', 'brake', 'filter', 'battery'][Math.floor(Math.random() * 4)];
  const res = http.get(`${BASE_URL}/api/v1/parts/search?q=${query}`, {
    tags: { name: 'searchParts' },
  });

  const success = check(res, {
    'search status is 200 or 503': (r) => r.status === 200 || r.status === 503,
  });

  responseTime.add(res.timings.duration);
  requestCount.add(1);
  if (!success && res.status !== 503) errorRate.add(1);
}

function viewPartDetails() {
  const partId = Math.floor(Math.random() * 1000) + 1;
  const res = http.get(`${BASE_URL}/api/v1/parts/${partId}`, {
    tags: { name: 'viewPartDetails' },
  });

  const success = check(res, {
    'part details status is 200 or 404 or 503': (r) => [200, 404, 503].includes(r.status),
  });

  responseTime.add(res.timings.duration);
  requestCount.add(1);
  if (!success && res.status !== 503) errorRate.add(1);
}

function submitQuote() {
  const payload = JSON.stringify({
    partIds: [Math.floor(Math.random() * 100) + 1],
    quantity: Math.floor(Math.random() * 10) + 1,
    email: `spike${Math.floor(Math.random() * 10000)}@example.com`,
  });

  const res = http.post(`${BASE_URL}/api/v1/quotes`, payload, {
    headers: { 'Content-Type': 'application/json' },
    tags: { name: 'submitQuote' },
    timeout: '30s', // Longer timeout during spike
  });

  const success = check(res, {
    'quote status is 201 or 400 or 503': (r) => [201, 400, 503].includes(r.status),
  });

  responseTime.add(res.timings.duration);
  requestCount.add(1);
  if (!success && res.status !== 503) errorRate.add(1);
}

export function teardown(data) {
  console.log('Traffic spike test completed');
  console.log('Review results for:');
  console.log('- Queue handling effectiveness');
  console.log('- Backpressure mechanisms');
  console.log('- Autoscaling response time (should add capacity within 2 min)');
  console.log('- Circuit breaker activation');
  console.log('- Rate limiting effectiveness');
  console.log('- Graceful degradation during spike');
  console.log('- Recovery time after spike subsides');
  console.log('- Data consistency after spike');
}
