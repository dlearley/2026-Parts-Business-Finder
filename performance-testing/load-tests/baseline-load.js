import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate, Trend, Counter } from 'k6/metrics';

const errorRate = new Rate('errors');
const responseTime = new Trend('response_time');
const requestCount = new Counter('requests');

export const options = {
  stages: [
    { duration: '2m', target: 100 },  // Ramp up to 100 users
    { duration: '5m', target: 100 },  // Stay at 100 users (baseline)
    { duration: '2m', target: 0 },    // Ramp down
  ],
  thresholds: {
    http_req_duration: ['p(50)<100', 'p(95)<200', 'p(99)<500'],
    errors: ['rate<0.05'],
    http_req_failed: ['rate<0.05'],
  },
};

const BASE_URL = __ENV.BASE_URL || 'http://localhost:8080';

// Realistic user scenarios
const scenarios = {
  browseParts: { weight: 40 },
  searchParts: { weight: 30 },
  viewPartDetails: { weight: 20 },
  submitQuote: { weight: 10 },
};

export function setup() {
  console.log('Starting baseline load test');
  console.log(`Target URL: ${BASE_URL}`);
}

export default function () {
  const scenario = selectRandom(scenarios);

  switch (scenario) {
    case 'browseParts':
      browseParts();
      break;
    case 'searchParts':
      searchParts();
      break;
    case 'viewPartDetails':
      viewPartDetails();
      break;
    case 'submitQuote':
      submitQuote();
      break;
  }

  sleep(Math.random() * 3 + 1); // Random think time 1-4s
}

function selectRandom(weighted) {
  const total = Object.values(weighted).reduce((sum, w) => sum + w.weight, 0);
  let random = Math.random() * total;

  for (const [key, value] of Object.entries(weighted)) {
    random -= value.weight;
    if (random <= 0) return key;
  }
  return Object.keys(weighted)[0];
}

function browseParts() {
  const res = http.get(`${BASE_URL}/api/v1/parts?page=${Math.floor(Math.random() * 10) + 1}`);
  const success = check(res, {
    'browse status is 200': (r) => r.status === 200,
    'has parts data': (r) => JSON.parse(r.body).data !== undefined,
  });

  responseTime.add(res.timings.duration);
  requestCount.add(1);
  if (!success) errorRate.add(1);
}

function searchParts() {
  const query = ['engine', 'brake', 'filter', 'battery', 'transmission'][Math.floor(Math.random() * 5)];
  const res = http.get(`${BASE_URL}/api/v1/parts/search?q=${query}`);
  const success = check(res, {
    'search status is 200': (r) => r.status === 200,
    'has search results': (r) => JSON.parse(r.body).results !== undefined,
  });

  responseTime.add(res.timings.duration);
  requestCount.add(1);
  if (!success) errorRate.add(1);
}

function viewPartDetails() {
  const partId = Math.floor(Math.random() * 1000) + 1;
  const res = http.get(`${BASE_URL}/api/v1/parts/${partId}`);
  const success = check(res, {
    'part details status is 200': (r) => r.status === 200 || r.status === 404,
    'has part data': (r) => r.status === 200 ? JSON.parse(r.body).id !== undefined : true,
  });

  responseTime.add(res.timings.duration);
  requestCount.add(1);
  if (!success) errorRate.add(1);
}

function submitQuote() {
  const payload = JSON.stringify({
    partIds: [Math.floor(Math.random() * 100) + 1],
    quantity: Math.floor(Math.random() * 10) + 1,
    email: `test${Math.floor(Math.random() * 1000)}@example.com`,
  });

  const res = http.post(`${BASE_URL}/api/v1/quotes`, payload, {
    headers: { 'Content-Type': 'application/json' },
  });

  const success = check(res, {
    'quote status is 201 or 400': (r) => r.status === 201 || r.status === 400,
    'response time < 500ms': (r) => r.timings.duration < 500,
  });

  responseTime.add(res.timings.duration);
  requestCount.add(1);
  if (!success) errorRate.add(1);
}

export function teardown(data) {
  console.log('Baseline load test completed');
}
