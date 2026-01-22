import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate, Trend } from 'k6/metrics';

const errorRate = new Rate('errors');
const responseTimeTrend = new Trend('response_time');

export const options = {
  stages: [
    { duration: '2m', target: 2000 },   // Normal load
    { duration: '30s', target: 20000 }, // Spike to 20000 users!
    { duration: '3m', target: 20000 },  // Stay at peak
    { duration: '2m', target: 2000 },   // Scale back to normal
    { duration: '1m', target: 0 },      // Ramp down
  ],
  thresholds: {
    'http_req_duration': ['p(95)<1000', 'p(99)<3000'],
    'http_req_failed': ['rate<0.05'], // Allow 5% error during spike
    'errors': ['rate<0.05'],
  },
};

const BASE_URL = __ENV.BASE_URL || 'http://localhost:3000';

export default function () {
  const endpoints = [
    '/api/health',
    '/api/leads',
    '/api/deals',
    '/api/search',
  ];

  const endpoint = endpoints[Math.floor(Math.random() * endpoints.length)];
  const url = `${BASE_URL}${endpoint}`;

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
    'response time acceptable': (r) => r.timings.duration < 3000,
  });

  errorRate.add(!success ? 1 : 0);

  sleep(0.5); // Shorter sleep for spike test
}

export function handleSummary(data) {
  return {
    'load-tests/results/spike-test-summary.json': JSON.stringify(data, null, 2),
  };
}
