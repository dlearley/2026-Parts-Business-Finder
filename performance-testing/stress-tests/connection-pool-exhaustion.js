import http from 'k6/http';
import { check } from 'k6';
import { Rate } from 'k6/metrics';

const errorRate = new Rate('errors');
const timeoutRate = new Rate('timeouts');
const connectionErrors = new Rate('connection_errors');

export const options = {
  scenarios: {
    connection_stress: {
      executor: 'constant-arrival-rate',
      rate: 200, // 200 requests per second
      timeUnit: '1s',
      duration: '5m',
      preAllocatedVUs: 100,
      maxVUs: 500,
      exec: 'connectionTest',
    },
    pool_exhaustion: {
      executor: 'ramping-vus',
      startVUs: 10,
      stages: [
        { duration: '2m', target: 100 },
        { duration: '2m', target: 300 },
        { duration: '2m', target: 500 },
        { duration: '2m', target: 0 },
      ],
      exec: 'poolExhaustionTest',
    },
  },
  thresholds: {
    errors: ['rate<0.3'],
    timeouts: ['rate<0.1'],
    connection_errors: ['rate<0.2'],
  },
};

const BASE_URL = __ENV.BASE_URL || 'http://localhost:8080';

export function setup() {
  console.log('Starting connection pool exhaustion test');
  console.log('Purpose: Test connection pool limits and graceful degradation');
}

export function connectionTest() {
  const res = http.get(`${BASE_URL}/api/v1/parts`, {
    tags: { name: 'connection_stress' },
    timeout: '5s',
  });

  const success = check(res, {
    'status is 200 or 503': (r) => r.status === 200 || r.status === 503,
    'response received': (r) => r.status !== 0,
  });

  if (res.status === 0) {
    connectionErrors.add(1);
    errorRate.add(1);
  } else if (res.status !== 200) {
    errorRate.add(1);
  }

  // Check for timeout indicators
  if (res.timings.duration > 4500) {
    timeoutRate.add(1);
  }
}

export function poolExhaustionTest() {
  // Simulate long-running queries that hold connections
  const startTime = Date.now();

  const res = http.get(`${BASE_URL}/api/v1/parts?delay=1000`, {
    tags: { name: 'pool_exhaustion' },
    timeout: '10s',
  });

  check(res, {
    'status is 200 or 503 or 429': (r) => [200, 503, 429].includes(r.status),
    'not connection refused': (r) => r.status !== 0,
  });

  if (res.status === 0) {
    connectionErrors.add(1);
    errorRate.add(1);
  } else if (res.status === 429) {
    // Too Many Requests - rate limiting active
    console.log('Rate limiting active - good sign');
  } else if (res.status === 503) {
    // Service Unavailable - circuit breaker active
    console.log('Circuit breaker active - good sign');
  } else if (res.status !== 200) {
    errorRate.add(1);
  }

  // Log response time for analysis
  const responseTime = Date.now() - startTime;
  if (responseTime > 8000) {
    console.log(`Slow response detected: ${responseTime}ms`);
    timeoutRate.add(1);
  }
}

export function teardown(data) {
  console.log('Connection pool exhaustion test completed');
  console.log('Review results for:');
  console.log('- Maximum concurrent connections');
  console.log('- Connection pool exhaustion point');
  console.log('- Circuit breaker activation');
  console.log('- Rate limiting effectiveness');
  console.log('- Error handling and graceful degradation');
}
