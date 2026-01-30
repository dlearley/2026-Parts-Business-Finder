/**
 * Parts Business Finder - Spike Load Test
 * 
 * This test simulates a traffic spike (marketing campaign, viral event):
 * - Spike to 3x normal load (1,500 users, 3,000 req/s)
 * - Duration: 10 minutes spike + 30 minutes recovery
 * - System should recover within 60 seconds after spike
 * 
 * Usage: k6 run k6-spike.js
 */

import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate, Trend } from 'k6/metrics';

const errorRate = new Rate('errors');
const searchDuration = new Trend('parts_search_duration');

export const options = {
  stages: [
    { duration: '2m', target: 500 },    // Ramp up to baseline (500 users)
    { duration: '5m', target: 500 },    // Hold baseline
    { duration: '30s', target: 1500 },  // SPIKE: Rapid increase to 3x
    { duration: '10m', target: 1500 },  // Hold spike load
    { duration: '30s', target: 500 },   // Drop back to baseline
    { duration: '5m', target: 500 },    // Recovery monitoring
    { duration: '2m', target: 0 },      // Ramp down
  ],
  thresholds: {
    http_req_duration: ['p(95)<1000', 'p(99)<3000'],  // Relaxed during spike
    errors: ['rate<0.01'],                            // Allow up to 1% errors during spike
    parts_search_duration: ['p(95)<500'],             // Search P95 < 500ms
  },
};

const BASE_URL = __ENV.BASE_URL || 'https://api.parts-finder.com';

const searchTerms = [
  'brake pads', 'oil filter', 'spark plugs', 'air filter', 'wiper blades',
  'battery', 'alternator', 'starter motor', 'fuel pump', 'water pump',
];

function randomItem(array) {
  return array[Math.floor(Math.random() * array.length)];
}

export default function () {
  // Focus on search operations during spike
  const searchTerm = randomItem(searchTerms);
  
  const searchStart = Date.now();
  const res = http.get(`${BASE_URL}/api/v1/parts/search`, {
    params: {
      q: searchTerm,
      limit: 20,
    },
    timeout: '10s',
  });
  searchDuration.add(Date.now() - searchStart);
  
  check(res, {
    'search status 200': (r) => r.status === 200,
    'search response time < 1s': (r) => r.timings.duration < 1000,
  });
  
  errorRate.add(res.status !== 200);
  
  // Minimal think time during spike to maximize load
  sleep(Math.random() * 0.5 + 0.5); // 0.5-1 second
}

export function setup() {
  console.log('Starting spike load test');
  console.log('⚠️  This test will spike to 3x normal load');
  
  const res = http.get(`${BASE_URL}/health`);
  if (res.status !== 200) {
    throw new Error(`Health check failed: ${res.status}`);
  }
  
  return { startTime: Date.now() };
}

export function teardown(data) {
  const duration = (Date.now() - data.startTime) / 1000;
  console.log(`Spike test completed in ${duration} seconds`);
  console.log('Check if system recovered within 60 seconds after spike ended');
}
