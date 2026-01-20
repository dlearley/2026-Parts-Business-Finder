import { check, sleep } from 'k6';
import http from 'k6/http';

const BASE_URL = __ENV.BASE_URL || 'http://localhost:3000';

export const options = {
  stages: [
    { duration: '2m', target: 10 },  // Ramp up to 10 users
    { duration: '5m', target: 10 },  // Stay at 10 users
    { duration: '2m', target: 50 },  // Ramp up to 50 users
    { duration: '5m', target: 50 },  // Stay at 50 users
    { duration: '2m', target: 100 }, // Ramp up to 100 users
    { duration: '5m', target: 100 }, // Stay at 100 users
    { duration: '2m', target: 0 },   // Ramp down to 0
  ],
  thresholds: {
    http_req_duration: ['p(95)<500', 'p(99)<1000'], // 95% of requests < 500ms, 99% < 1s
    http_req_failed: ['rate<0.01'], // Error rate < 1%
  },
};

let authToken = '';

export function setup() {
  // Login to get auth token
  const loginRes = http.post(`${BASE_URL}/api/v1/auth/login`, JSON.stringify({
    email: 'test@example.com',
    password: 'testpassword',
  }), {
    headers: { 'Content-Type': 'application/json' },
  });

  if (loginRes.status !== 200) {
    throw new Error('Failed to login');
  }

  return { token: loginRes.json('token') };
}

export default function(data) {
  const headers = {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${data.token}`,
  };

  // Test: List deals
  const listDealsRes = http.get(`${BASE_URL}/api/v1/crm/deals`, { headers });
  check(listDealsRes, {
    'list deals status is 200': (r) => r.status === 200,
    'list deals response time < 500ms': (r) => r.timings.duration < 500,
  });

  sleep(1);

  // Test: Get deal by ID
  const dealId = 'deal-123';
  const getDealRes = http.get(`${BASE_URL}/api/v1/crm/deals/${dealId}`, { headers });
  check(getDealRes, {
    'get deal status is 200': (r) => r.status === 200,
    'get deal response time < 300ms': (r) => r.timings.duration < 300,
  });

  sleep(1);

  // Test: List leads
  const listLeadsRes = http.get(`${BASE_URL}/api/v1/crm/leads`, { headers });
  check(listLeadsRes, {
    'list leads status is 200': (r) => r.status === 200,
    'list leads response time < 500ms': (r) => r.timings.duration < 500,
  });

  sleep(1);

  // Test: Get metrics
  const metricsRes = http.get(`${BASE_URL}/metrics`, { headers });
  check(metricsRes, {
    'metrics status is 200': (r) => r.status === 200,
    'metrics response time < 200ms': (r) => r.timings.duration < 200,
  });

  sleep(2);
}
