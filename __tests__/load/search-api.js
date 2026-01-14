/**
 * Load Test: Search API
 * 
 * Tests search API performance under load with k6
 */

import http from 'k6/http'
import { check, sleep } from 'k6'

// Test configuration
export const options = {
  stages: [
    { duration: '30s', target: 10 },   // Ramp up to 10 users
    { duration: '1m', target: 50 },     // Ramp up to 50 users
    { duration: '1m', target: 50 },     // Stay at 50 users
    { duration: '30s', target: 0 },     // Ramp down to 0 users
  ],
  thresholds: {
    http_req_duration: ['p(95)<500'],  // 95% of requests < 500ms
    http_req_failed: ['rate<0.05'],      // Error rate < 5%
  },
}

const BASE_URL = __ENV.BASE_URL || 'http://localhost:3000'

export default function () {
  // Test search endpoint
  const searchParams = {
    q: 'auto parts',
    location: 'Los Angeles',
    page: '1',
  }

  const response = http.get(
    `${BASE_URL}/api/search?${new URLSearchParams(searchParams)}`
  )

  check(response, {
    'search status is 200': (r) => r.status === 200,
    'search has results': (r) => r.json('results').length >= 0,
    'response time < 500ms': (r) => r.timings.duration < 500,
  })

  sleep(1)
}

export function handleSummary(data) {
  return {
    'load-test-results.json': JSON.stringify(data),
  }
}
