import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate, Trend, Counter } from 'k6/metrics';

const errorRate = new Rate('errors');
const responseTime = new Trend('response_time');
const requestCount = new Counter('requests');
const memoryLeak = new Trend('memory_usage');

export const options = {
  stages: [
    { duration: '10m', target: 200 }, // Ramp up to expected production load
    { duration: '4h', target: 200 },  // Sustain for 4 hours (endurance test)
    { duration: '10m', target: 0 },   // Ramp down
  ],
  thresholds: {
    http_req_duration: ['p(50)<150', 'p(95)<300', 'p(99)<500'],
    errors: ['rate<0.01'],
    http_req_failed: ['rate<0.01'],
    // Detect performance degradation over time
    'response_time{scenario:default}': ['avg<200'],
  },
};

const BASE_URL = __ENV.BASE_URL || 'http://localhost:8080';

let startTime = Date.now();
let hourlyCheck = 3600000; // 1 hour in ms

export function setup() {
  console.log('Starting endurance test - 4 hour sustained load');
  console.log('Purpose: Monitor for memory leaks, resource accumulation, and performance degradation');
  console.log(`Target URL: ${BASE_URL}`);
  console.log('Test started at:', new Date().toISOString());
}

export default function () {
  const elapsed = Date.now() - startTime;

  // Log status every hour
  if (elapsed % hourlyCheck < 1000) {
    console.log(`Endurance test running for ${Math.floor(elapsed / 3600000)} hours`);
    console.log(`Total requests: ${requestCount.name}`);
    console.log(`Current error rate: ${errorRate.name}`);
  }

  // Mix of operations
  const op = Math.random();
  if (op < 0.5) {
    browseParts();
  } else if (op < 0.8) {
    searchParts();
  } else if (op < 0.95) {
    viewPartDetails();
  } else {
    submitQuote();
  }

  sleep(Math.random() * 2 + 1);
}

function browseParts() {
  const res = http.get(`${BASE_URL}/api/v1/parts?page=${Math.floor(Math.random() * 20) + 1}`);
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
  if (!success) {
    errorRate.add(1);
    console.log(`Error at ${Date.now()}: browseParts failed with status ${res.status}`);
  }
}

function searchParts() {
  const query = ['engine', 'brake', 'filter', 'battery', 'transmission'][Math.floor(Math.random() * 5)];
  const res = http.get(`${BASE_URL}/api/v1/parts/search?q=${query}`);
  const success = check(res, {
    'search status is 200': (r) => r.status === 200,
  });

  responseTime.add(res.timings.duration);
  requestCount.add(1);
  if (!success) {
    errorRate.add(1);
    console.log(`Error at ${Date.now()}: searchParts failed with status ${res.status}`);
  }
}

function viewPartDetails() {
  const partId = Math.floor(Math.random() * 1000) + 1;
  const res = http.get(`${BASE_URL}/api/v1/parts/${partId}`);
  const success = check(res, {
    'part details status is 200 or 404': (r) => r.status === 200 || r.status === 404,
  });

  responseTime.add(res.timings.duration);
  requestCount.add(1);
  if (!success) {
    errorRate.add(1);
    console.log(`Error at ${Date.now()}: viewPartDetails failed with status ${res.status}`);
  }
}

function submitQuote() {
  const payload = JSON.stringify({
    partIds: [Math.floor(Math.random() * 100) + 1],
    quantity: Math.floor(Math.random() * 10) + 1,
    email: `endurance${Math.floor(Math.random() * 10000)}@example.com`,
  });

  const res = http.post(`${BASE_URL}/api/v1/quotes`, payload, {
    headers: { 'Content-Type': 'application/json' },
  });

  const success = check(res, {
    'quote status is 201 or 400': (r) => r.status === 201 || r.status === 400,
  });

  responseTime.add(res.timings.duration);
  requestCount.add(1);
  if (!success) {
    errorRate.add(1);
    console.log(`Error at ${Date.now()}: submitQuote failed with status ${res.status}`);
  }
}

export function teardown(data) {
  const totalTime = Date.now() - startTime;
  const hours = totalTime / 3600000;

  console.log('Endurance test completed');
  console.log(`Total duration: ${hours.toFixed(2)} hours`);
  console.log(`Total requests: ${requestCount.name}`);
  console.log(`Error rate: ${errorRate.name}`);
  console.log(`Average response time: ${responseTime.name}`);
  console.log('Test ended at:', new Date().toISOString());
  console.log('');
  console.log('Review for:');
  console.log('- Memory leaks (increasing memory usage over time)');
  console.log('- Performance degradation (slower response times)');
  console.log('- Resource accumulation (open connections, file handles)');
  console.log('- Log rotation effectiveness');
  console.log('- Database connection stability');
}
