/**
 * Parts Business Finder - Endurance (Soak) Test
 * 
 * This test runs for 24 hours to detect:
 * - Memory leaks
 * - Connection pool exhaustion
 * - Gradual performance degradation
 * - Resource leaks
 * 
 * Usage: k6 run k6-endurance.js
 */

import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate, Trend, Counter, Gauge } from 'k6/metrics';

const errorRate = new Rate('errors');
const searchDuration = new Trend('parts_search_duration');
const requestsCompleted = new Counter('requests_completed');
const hourlyErrorRate = new Gauge('hourly_error_rate');

export const options = {
  stages: [
    { duration: '10m', target: 500 },   // Ramp up to baseline
    { duration: '23h40m', target: 500 }, // Hold steady for 23h 40m
    { duration: '10m', target: 0 },     // Ramp down
  ],
  thresholds: {
    http_req_duration: ['p(95)<500', 'p(99)<2000'],
    errors: ['rate<0.001'],  // Strict: < 0.1% over entire test
    parts_search_duration: ['p(95)<300'],
  },
};

const BASE_URL = __ENV.BASE_URL || 'https://api.parts-finder.com';

const searchTerms = [
  'brake pads', 'oil filter', 'spark plugs', 'air filter', 'wiper blades',
  'battery', 'alternator', 'starter motor', 'fuel pump', 'water pump',
  'timing belt', 'serpentine belt', 'radiator', 'thermostat', 'oxygen sensor',
];

const vehicleMakes = ['Toyota', 'Honda', 'Ford', 'Chevrolet', 'BMW', 'Mercedes'];
const years = ['2020', '2021', '2022', '2023', '2024', '2025'];

function randomItem(array) {
  return array[Math.floor(Math.random() * array.length)];
}

// Track errors per hour for trend analysis
let hourlyErrors = 0;
let hourlyRequests = 0;
let lastHour = 0;

export default function () {
  const currentHour = Math.floor(Date.now() / 3600000);
  
  // Reset hourly counters
  if (currentHour !== lastHour) {
    if (hourlyRequests > 0) {
      hourlyErrorRate.add(hourlyErrors / hourlyRequests);
      console.log(`Hour ${lastHour}: ${hourlyErrors}/${hourlyRequests} errors (${(hourlyErrors/hourlyRequests*100).toFixed(3)}%)`);
    }
    hourlyErrors = 0;
    hourlyRequests = 0;
    lastHour = currentHour;
  }
  
  const scenario = Math.random();
  
  if (scenario < 0.5) {
    // 50% search
    partsSearch();
  } else if (scenario < 0.75) {
    // 25% view details
    viewPart();
  } else if (scenario < 0.9) {
    // 15% filters
    filteredSearch();
  } else {
    // 10% misc operations
    miscOperations();
  }
  
  hourlyRequests++;
  requestsCompleted.add(1);
  
  // Normal think time
  sleep(Math.random() * 3 + 1);
}

function partsSearch() {
  const searchTerm = randomItem(searchTerms);
  
  const start = Date.now();
  const res = http.get(`${BASE_URL}/api/v1/parts/search`, {
    params: { q: searchTerm, limit: 20 },
  });
  searchDuration.add(Date.now() - start);
  
  const success = check(res, {
    'search status 200': (r) => r.status === 200,
  });
  
  if (!success) hourlyErrors++;
  errorRate.add(!success);
}

function viewPart() {
  // Search first
  const res = http.get(`${BASE_URL}/api/v1/parts/search`, {
    params: { q: randomItem(searchTerms), limit: 5 },
  });
  
  if (res.status === 200) {
    try {
      const results = JSON.parse(res.body).results;
      if (results && results.length > 0) {
        const partId = results[0].id;
        const detailRes = http.get(`${BASE_URL}/api/v1/parts/${partId}`);
        
        const success = check(detailRes, {
          'part detail status 200': (r) => r.status === 200,
        });
        
        if (!success) hourlyErrors++;
        errorRate.add(!success);
      }
    } catch (e) {
      // Ignore parse errors
    }
  }
}

function filteredSearch() {
  const searchTerm = randomItem(searchTerms);
  const make = randomItem(vehicleMakes);
  const year = randomItem(years);
  
  const res = http.get(`${BASE_URL}/api/v1/parts/search`, {
    params: {
      q: searchTerm,
      make: make,
      year: year,
      sort: 'price_asc',
      limit: 50,
    },
  });
  
  const success = check(res, {
    'filtered search status 200': (r) => r.status === 200,
  });
  
  if (!success) hourlyErrors++;
  errorRate.add(!success);
}

function miscOperations() {
  // Health check
  let res = http.get(`${BASE_URL}/health`);
  check(res, { 'health status 200': (r) => r.status === 200 });
  
  sleep(1);
  
  // Categories
  res = http.get(`${BASE_URL}/api/v1/categories`);
  const success = check(res, { 'categories status 200': (r) => r.status === 200 });
  
  if (!success) hourlyErrors++;
  errorRate.add(!success);
}

export function setup() {
  console.log('Starting endurance (soak) test');
  console.log('Duration: 24 hours');
  console.log('Purpose: Detect memory leaks, connection pool issues, gradual degradation');
  console.log('');
  console.log('Monitor these metrics throughout the test:');
  console.log('- Application memory usage (should be stable)');
  console.log('- Database connection count (should be stable)');
  console.log('- Response time trends (should not increase)');
  console.log('- Error rate trends (should be stable)');
  
  const res = http.get(`${BASE_URL}/health`);
  if (res.status !== 200) {
    throw new Error(`Health check failed: ${res.status}`);
  }
  
  return { startTime: Date.now() };
}

export function teardown(data) {
  const duration = (Date.now() - data.startTime) / 1000 / 3600;
  console.log(`Endurance test completed after ${duration.toFixed(2)} hours`);
  console.log('');
  console.log('Post-test analysis:');
  console.log('1. Check memory trends in Grafana');
  console.log('2. Check connection pool metrics');
  console.log('3. Check hourly error rate trends');
  console.log('4. Check response time trends');
}
