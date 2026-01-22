import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate, Trend, Counter } from 'k6/metrics';

const errorRate = new Rate('errors');
const responseTimeTrend = new Trend('response_time');
const memoryLeaks = new Counter('potential_memory_leaks');

export const options = {
  stages: [
    { duration: '10m', target: 5000 },  // Ramp up to 5000 users
    { duration: '24h', target: 5000 },  // Stay at 5000 for 24 hours
    { duration: '10m', target: 0 },     // Ramp down
  ],
  thresholds: {
    'http_req_duration': ['p(95)<500'],
    'http_req_failed': ['rate<0.001'], // Very low error rate for stability
    'errors': ['rate<0.001'],
  },
};

const BASE_URL = __ENV.BASE_URL || 'http://localhost:3000';

let requestCount = 0;
let lastMemoryCheck = Date.now();

export default function () {
  requestCount++;

  const endpoints = [
    { path: '/api/leads', weight: 40 },
    { path: '/api/deals', weight: 30 },
    { path: '/api/search', weight: 20 },
    { path: '/api/reports', weight: 10 },
  ];

  const rand = Math.random() * 100;
  let cumulative = 0;
  let selectedEndpoint = endpoints[0].path;

  for (const endpoint of endpoints) {
    cumulative += endpoint.weight;
    if (rand <= cumulative) {
      selectedEndpoint = endpoint.path;
      break;
    }
  }

  const url = `${BASE_URL}${selectedEndpoint}`;
  const params = {
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${__ENV.API_TOKEN || 'test-token'}`,
    },
  };

  const response = http.get(url, params);
  responseTimeTrend.add(response.timings.duration);

  const success = check(response, {
    'status is 200': (r) => r.status === 200,
    'response time stable': (r) => r.timings.duration < 500,
    'no server errors': (r) => r.status < 500,
  });

  errorRate.add(!success ? 1 : 0);

  // Check for response time degradation (potential memory leak indicator)
  if (requestCount % 1000 === 0) {
    const now = Date.now();
    const timeSinceLastCheck = (now - lastMemoryCheck) / 1000;
    
    if (response.timings.duration > 1000 && timeSinceLastCheck > 3600) {
      memoryLeaks.add(1);
      console.log(`Potential performance degradation detected at ${new Date().toISOString()}`);
    }
    
    lastMemoryCheck = now;
  }

  sleep(Math.random() * 3 + 1); // 1-4 seconds
}

export function handleSummary(data) {
  const report = {
    ...data,
    analysis: {
      stability: data.metrics.http_req_failed?.values.rate < 0.001 ? 'STABLE' : 'UNSTABLE',
      performance: data.metrics.http_req_duration?.values.p95 < 500 ? 'GOOD' : 'DEGRADED',
      potentialMemoryLeaks: data.metrics.potential_memory_leaks?.values.count || 0,
    },
  };

  return {
    'load-tests/results/soak-test-summary.json': JSON.stringify(report, null, 2),
  };
}
