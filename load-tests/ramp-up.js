import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate, Trend, Counter } from 'k6/metrics';

// Custom metrics
const errorRate = new Rate('errors');
const responseTimeTrend = new Trend('response_time');
const requestCounter = new Counter('requests');

// Test configuration
export const options = {
  stages: [
    { duration: '5m', target: 1000 },   // Ramp up to 1000 users in 5 minutes
    { duration: '5m', target: 3000 },   // Ramp up to 3000 users
    { duration: '5m', target: 5000 },   // Ramp up to 5000 users
    { duration: '5m', target: 7000 },   // Ramp up to 7000 users
    { duration: '10m', target: 10000 }, // Ramp up to 10000 users in 10 minutes
    { duration: '30m', target: 10000 }, // Stay at 10000 users for 30 minutes
    { duration: '5m', target: 5000 },   // Ramp down to 5000
    { duration: '5m', target: 0 },      // Ramp down to 0
  ],
  thresholds: {
    'http_req_duration': ['p(95)<500', 'p(99)<2000'], // 95% < 500ms, 99% < 2s
    'http_req_failed': ['rate<0.01'],                 // Error rate < 1%
    'errors': ['rate<0.01'],
    'http_reqs': ['rate>100'],                        // Throughput > 100 req/s
  },
};

const BASE_URL = __ENV.BASE_URL || 'http://localhost:3000';

// Test scenarios
const scenarios = {
  searchLeads: {
    weight: 40,
    endpoint: '/api/leads/search',
    method: 'GET',
  },
  createLead: {
    weight: 20,
    endpoint: '/api/leads',
    method: 'POST',
  },
  getDeals: {
    weight: 25,
    endpoint: '/api/deals',
    method: 'GET',
  },
  updateDeal: {
    weight: 10,
    endpoint: '/api/deals',
    method: 'PUT',
  },
  generateReport: {
    weight: 5,
    endpoint: '/api/reports',
    method: 'POST',
  },
};

function selectScenario() {
  const rand = Math.random() * 100;
  let cumulative = 0;
  
  for (const [name, scenario] of Object.entries(scenarios)) {
    cumulative += scenario.weight;
    if (rand <= cumulative) {
      return scenario;
    }
  }
  
  return scenarios.searchLeads;
}

export default function () {
  const scenario = selectScenario();
  
  const params = {
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${__ENV.API_TOKEN || 'test-token'}`,
    },
    tags: {
      endpoint: scenario.endpoint,
      method: scenario.method,
    },
  };

  let response;
  const url = `${BASE_URL}${scenario.endpoint}`;

  if (scenario.method === 'GET') {
    response = http.get(url, params);
  } else if (scenario.method === 'POST') {
    const payload = JSON.stringify({
      name: `Test Lead ${Date.now()}`,
      email: `test${Date.now()}@example.com`,
      company: 'Test Company',
      status: 'new',
    });
    response = http.post(url, payload, params);
  } else if (scenario.method === 'PUT') {
    const payload = JSON.stringify({
      id: Math.floor(Math.random() * 10000),
      status: 'updated',
    });
    response = http.put(`${url}/${Math.floor(Math.random() * 10000)}`, payload, params);
  }

  // Record metrics
  requestCounter.add(1);
  responseTimeTrend.add(response.timings.duration);
  
  const success = check(response, {
    'status is 200-299': (r) => r.status >= 200 && r.status < 300,
    'response time < 500ms': (r) => r.timings.duration < 500,
    'response time < 2000ms': (r) => r.timings.duration < 2000,
    'has valid response': (r) => r.body && r.body.length > 0,
  });

  if (!success) {
    errorRate.add(1);
    console.log(`Failed request: ${scenario.endpoint} - Status: ${response.status}`);
  } else {
    errorRate.add(0);
  }

  // Think time between requests
  sleep(Math.random() * 2 + 1); // 1-3 seconds
}

export function handleSummary(data) {
  return {
    'load-tests/results/ramp-up-summary.json': JSON.stringify(data, null, 2),
    stdout: textSummary(data, { indent: ' ', enableColors: true }),
  };
}

function textSummary(data, options) {
  const indent = options.indent || '';
  const enableColors = options.enableColors || false;
  
  let output = `\n${indent}Test Summary:\n`;
  output += `${indent}=============\n\n`;
  
  if (data.metrics.http_req_duration) {
    output += `${indent}Response Times:\n`;
    output += `${indent}  p50: ${data.metrics.http_req_duration.values.p50.toFixed(2)}ms\n`;
    output += `${indent}  p95: ${data.metrics.http_req_duration.values.p95.toFixed(2)}ms\n`;
    output += `${indent}  p99: ${data.metrics.http_req_duration.values.p99.toFixed(2)}ms\n\n`;
  }
  
  if (data.metrics.http_reqs) {
    output += `${indent}Requests:\n`;
    output += `${indent}  Total: ${data.metrics.http_reqs.values.count}\n`;
    output += `${indent}  Rate: ${data.metrics.http_reqs.values.rate.toFixed(2)}/s\n\n`;
  }
  
  if (data.metrics.http_req_failed) {
    output += `${indent}Error Rate: ${(data.metrics.http_req_failed.values.rate * 100).toFixed(2)}%\n`;
  }
  
  return output;
}
