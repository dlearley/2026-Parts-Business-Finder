import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate, Trend, Counter } from 'k6/metrics';

const errorRate = new Rate('errors');
const responseTime = new Trend('response_time');
const requestCount = new Counter('requests');

export const options = {
  stages: [
    { duration: '5m', target: 100 },   // Start at baseline
    { duration: '5m', target: 500 },   // Ramp to 5x load
    { duration: '10m', target: 500 },  // Hold at 5x (stress point)
    { duration: '5m', target: 1000 },  // Ramp to 10x (extreme stress)
    { duration: '10m', target: 1000 }, // Hold at 10x (find breaking point)
    { duration: '5m', target: 2000 },  // Ramp to 20x (push to limit)
    { duration: '5m', target: 2000 },  // Hold at 20x
    { duration: '5m', target: 0 },     // Immediate recovery test
  ],
  thresholds: {
    http_req_duration: ['p(95)<1000'], // Relaxed threshold for stress
    errors: ['rate<0.5'], // Allow up to 50% errors to find breaking point
  },
  noConnectionReuse: true, // Simulate new connections (stress connection pool)
};

const BASE_URL = __ENV.BASE_URL || 'http://localhost:8080';

export function setup() {
  console.log('Starting extreme load stress test');
  console.log('Purpose: Identify breaking points and graceful degradation patterns');
  console.log(`Target URL: ${BASE_URL}`);
}

export default function () {
  // Mix of read and write operations
  const isWrite = Math.random() < 0.2; // 20% writes

  if (isWrite) {
    submitQuote();
  } else {
    const readOp = Math.random();
    if (readOp < 0.5) {
      browseParts();
    } else if (readOp < 0.8) {
      searchParts();
    } else {
      viewPartDetails();
    }
  }

  sleep(Math.random() * 1 + 0.1); // Minimal think time for stress
}

function browseParts() {
  const res = http.get(`${BASE_URL}/api/v1/parts?page=${Math.floor(Math.random() * 50) + 1}`, {
    tags: { name: 'browseParts' },
  });
  check(res, {
    'browse status is 200': (r) => r.status === 200,
  });
  responseTime.add(res.timings.duration);
  requestCount.add(1);
  if (res.status !== 200) errorRate.add(1);
}

function searchParts() {
  const query = ['engine', 'brake', 'filter', 'battery'][Math.floor(Math.random() * 4)];
  const res = http.get(`${BASE_URL}/api/v1/parts/search?q=${query}`, {
    tags: { name: 'searchParts' },
  });
  check(res, {
    'search status is 200': (r) => r.status === 200,
  });
  responseTime.add(res.timings.duration);
  requestCount.add(1);
  if (res.status !== 200) errorRate.add(1);
}

function viewPartDetails() {
  const partId = Math.floor(Math.random() * 1000) + 1;
  const res = http.get(`${BASE_URL}/api/v1/parts/${partId}`, {
    tags: { name: 'viewPartDetails' },
  });
  check(res, {
    'part details status is 200': (r) => r.status === 200 || r.status === 404,
  });
  responseTime.add(res.timings.duration);
  requestCount.add(1);
  if (res.status !== 200 && res.status !== 404) errorRate.add(1);
}

function submitQuote() {
  const payload = JSON.stringify({
    partIds: [Math.floor(Math.random() * 100) + 1],
    quantity: Math.floor(Math.random() * 10) + 1,
    email: `stress${Math.floor(Math.random() * 10000)}@example.com`,
  });

  const res = http.post(`${BASE_URL}/api/v1/quotes`, payload, {
    headers: { 'Content-Type': 'application/json' },
    tags: { name: 'submitQuote' },
    timeout: '10s',
  });

  check(res, {
    'quote status is 201 or 400 or 503': (r) => [201, 400, 503].includes(r.status),
    'circuit breaker active': (r) => r.status === 503,
  });
  responseTime.add(res.timings.duration);
  requestCount.add(1);
  if (![201, 400, 503].includes(res.status)) errorRate.add(1);
}

export function teardown(data) {
  console.log('Extreme load stress test completed');
  console.log('Review results for:');
  console.log('- Breaking point (error rate spike)');
  console.log('- Circuit breaker activation');
  console.log('- Graceful degradation patterns');
  console.log('- Recovery after load reduction');
}
