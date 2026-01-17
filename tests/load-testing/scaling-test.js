/**
 * Load Testing Scenarios for Auto-Scaling Validation
 * 
 * Requires: k6 (https://k6.io/)
 * Install: sudo apt-get install k6
 * 
 * Run: k6 run scaling-test.js
 */

import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate } from 'k6/metrics';

const failureRate = new Rate('failed_requests');
const BASE_URL = __ENV.TARGET_URL || 'https://api.parts-finder.com';

export const options = {
  scenarios: {
    gradual_ramp_up: {
      executor: 'ramping-vus',
      startVUs: 1,
      stages: [
        { duration: '1m', target: 10 },
        { duration: '2m', target: 50 },
        { duration: '2m', target: 100 },
        { duration: '1m', target: 0 },
      ],
      gracefulRampDown: '30s',
      exec: 'gradualLoad',
    },
    traffic_spike: {
      executor: 'ramping-vus',
      startTime: '7m',
      startVUs: 10,
      stages: [
        { duration: '10s', target: 100 },
        { duration: '2m', target: 100 },
        { duration: '30s', target: 0 },
      ],
      gracefulRampDown: '30s',
      exec: 'spikeLoad',
    },
    sustained_load: {
      executor: 'constant-vus',
      startTime: '10m',
      vus: 80,
      duration: '5m',
      exec: 'sustainedLoad',
    },
    drop_test: {
      executor: 'ramping-vus',
      startTime: '15m',
      startVUs: 100,
      stages: [
        { duration: '30s', target: 5 },
        { duration: '5m', target: 5 },
      ],
      exec: 'dropLoad',
    },
  },
  thresholds: {
    http_req_duration: ['p(95)<500', 'p(99)<1000'],
    failed_requests: ['rate<0.05'],
    http_req_failed: ['rate<0.05'],
  },
};

function makeRequest(endpoint) {
  const response = http.get(`${BASE_URL}${endpoint}`);
  
  const success = check(response, {
    'status is 200': (r) => r.status === 200,
    'response time < 500ms': (r) => r.timings.duration < 500,
  });
  
  failureRate.add(!success);
  
  return response;
}

export function gradualLoad() {
  const endpoints = [
    '/api/parts',
    '/api/search?q=brake',
    '/api/search?q=engine',
    '/api/categories',
    '/health',
  ];
  
  const endpoint = endpoints[Math.floor(Math.random() * endpoints.length)];
  makeRequest(endpoint);
  
  sleep(Math.random() * 2 + 1);
}

export function spikeLoad() {
  const endpoint = '/api/search?q=test';
  makeRequest(endpoint);
  
  sleep(Math.random() * 0.5);
}

export function sustainedLoad() {
  const endpoints = [
    '/api/parts',
    '/api/search?q=brake',
    '/api/categories',
  ];
  
  const endpoint = endpoints[Math.floor(Math.random() * endpoints.length)];
  makeRequest(endpoint);
  
  sleep(Math.random() * 1);
}

export function dropLoad() {
  makeRequest('/api/health');
  sleep(Math.random() * 5 + 2);
}

export function handleSummary(data) {
  console.log('');
  console.log('=== Scaling Test Summary ===');
  console.log(`Total Requests: ${data.metrics.http_reqs.values.count}`);
  console.log(`Failed Requests: ${(data.metrics.failed_requests.values.rate * 100).toFixed(2)}%`);
  console.log(`Avg Response Time: ${data.metrics.http_req_duration.values.avg.toFixed(2)}ms`);
  console.log(`P95 Response Time: ${data.metrics.http_req_duration.values['p(95)'].toFixed(2)}ms`);
  console.log(`P99 Response Time: ${data.metrics.http_req_duration.values['p(99)'].toFixed(2)}ms`);
  console.log('');
  console.log('Next steps:');
  console.log('  1. Check HPA status: kubectl get hpa -n parts-finder');
  console.log('  2. Review scaling events: kubectl get events -n parts-finder | grep -i scale');
  console.log('  3. Verify no errors: kubectl logs -n parts-finder -l app=parts-finder-api --tail=50');
  
  return {
    'stdout': JSON.stringify(data, null, 2),
  };
}
