import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate, Trend, Counter } from 'k6/metrics';

const errorRate = new Rate('errors');
const responseTime = new Trend('response_time');
const requestCount = new Counter('requests');

export const options = {
  stages: [
    { duration: '5m', target: 100 },   // 1x expected load
    { duration: '10m', target: 100 },  // Hold at 1x
    { duration: '5m', target: 200 },   // 2x expected load
    { duration: '10m', target: 200 },  // Hold at 2x
    { duration: '5m', target: 300 },   // 3x expected load
    { duration: '10m', target: 300 },  // Hold at 3x (target: sustain with zero errors)
    { duration: '5m', target: 0 },     // Ramp down
  ],
  thresholds: {
    http_req_duration: ['p(50)<150', 'p(95)<300', 'p(99)<500'], // SLA: P99 < 500ms
    errors: ['rate<0'], // Target: zero errors at 3x load
    http_req_failed: ['rate<0'],
    http_reqs: ['rate>50'], // Minimum throughput
  },
};

const BASE_URL = __ENV.BASE_URL || 'http://localhost:8080';

const scenarios = {
  browseParts: { weight: 40 },
  searchParts: { weight: 30 },
  viewPartDetails: { weight: 20 },
  submitQuote: { weight: 10 },
};

export function setup() {
  console.log('Starting incremental load test - testing 1x to 3x expected load');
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

  sleep(Math.random() * 2 + 0.5); // Reduced think time for load test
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
  const res = http.get(`${BASE_URL}/api/v1/parts?page=${Math.floor(Math.random() * 20) + 1}`, {
    tags: { name: 'browseParts' },
  });
  const success = check(res, {
    'browse status is 200': (r) => r.status === 200,
    'has parts data': (r) => {
      try {
        return JSON.parse(r.body).data !== undefined;
      } catch (e) {
        return false;
      }
    },
  });

  responseTime.add(res.timings.duration);
  requestCount.add(1);
  if (!success) errorRate.add(1);
}

function searchParts() {
  const query = ['engine', 'brake', 'filter', 'battery', 'transmission', 'alternator', 'radiator'][Math.floor(Math.random() * 7)];
  const res = http.get(`${BASE_URL}/api/v1/parts/search?q=${query}`, {
    tags: { name: 'searchParts' },
  });
  const success = check(res, {
    'search status is 200': (r) => r.status === 200,
    'has search results': (r) => {
      try {
        return JSON.parse(r.body).results !== undefined;
      } catch (e) {
        return false;
      }
    },
  });

  responseTime.add(res.timings.duration);
  requestCount.add(1);
  if (!success) errorRate.add(1);
}

function viewPartDetails() {
  const partId = Math.floor(Math.random() * 1000) + 1;
  const res = http.get(`${BASE_URL}/api/v1/parts/${partId}`, {
    tags: { name: 'viewPartDetails' },
  });
  const success = check(res, {
    'part details status is 200 or 404': (r) => r.status === 200 || r.status === 404,
    'has part data': (r) => r.status === 200 ? (() => {
      try {
        return JSON.parse(r.body).id !== undefined;
      } catch (e) {
        return false;
      }
    })() : true,
  });

  responseTime.add(res.timings.duration);
  requestCount.add(1);
  if (!success) errorRate.add(1);
}

function submitQuote() {
  const payload = JSON.stringify({
    partIds: [Math.floor(Math.random() * 100) + 1, Math.floor(Math.random() * 100) + 1],
    quantity: Math.floor(Math.random() * 10) + 1,
    email: `test${Math.floor(Math.random() * 10000)}@example.com`,
  });

  const res = http.post(`${BASE_URL}/api/v1/quotes`, payload, {
    headers: { 'Content-Type': 'application/json' },
    tags: { name: 'submitQuote' },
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
  console.log('Incremental load test completed');
}
