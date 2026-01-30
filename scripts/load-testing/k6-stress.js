/**
 * Parts Business Finder - Stress Test
 * 
 * This test finds the system breaking point:
 * - Gradual load increase until failure
 * - Identifies maximum capacity
 * - Documents degradation behavior
 * 
 * Usage: k6 run k6-stress.js
 */

import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate, Trend, Counter } from 'k6/metrics';

const errorRate = new Rate('errors');
const searchDuration = new Trend('parts_search_duration');
const successfulRequests = new Counter('successful_requests');
const failedRequests = new Counter('failed_requests');

export const options = {
  stages: [
    { duration: '5m', target: 500 },    // Baseline
    { duration: '5m', target: 1000 },   // 2x baseline
    { duration: '5m', target: 1500 },   // 3x baseline
    { duration: '5m', target: 2000 },   // 4x baseline
    { duration: '5m', target: 2500 },   // 5x baseline
    { duration: '5m', target: 3000 },   // 6x baseline
    { duration: '5m', target: 3500 },   // 7x baseline (expect breaking)
    { duration: '5m', target: 4000 },   // 8x baseline
    { duration: '2m', target: 0 },      // Ramp down
  ],
  // No strict thresholds - we want to find the breaking point
  thresholds: {
    errors: ['rate<0.5'],  // Fail test if > 50% error rate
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
  const searchTerm = randomItem(searchTerms);
  
  const searchStart = Date.now();
  const res = http.get(`${BASE_URL}/api/v1/parts/search`, {
    params: {
      q: searchTerm,
      limit: 20,
    },
    timeout: '30s',  // Longer timeout for stress conditions
  });
  searchDuration.add(Date.now() - searchStart);
  
  const success = res.status === 200;
  
  check(res, {
    'status 200': (r) => r.status === 200,
  });
  
  if (success) {
    successfulRequests.add(1);
  } else {
    failedRequests.add(1);
    console.log(`Error at VU ${__VU}: status=${res.status}, error=${res.error}`);
  }
  
  errorRate.add(!success);
  
  // Minimal sleep during stress test
  sleep(Math.random() * 0.5);
}

export function setup() {
  console.log('Starting stress test');
  console.log('⚠️  This test will push the system to failure');
  console.log('Monitor infrastructure closely');
  
  const res = http.get(`${BASE_URL}/health`);
  if (res.status !== 200) {
    throw new Error(`Health check failed: ${res.status}`);
  }
  
  return { startTime: Date.now() };
}

export function teardown(data) {
  const duration = (Date.now() - data.startTime) / 1000;
  console.log(`Stress test completed in ${duration} seconds`);
  console.log('Review metrics to identify breaking point');
}
