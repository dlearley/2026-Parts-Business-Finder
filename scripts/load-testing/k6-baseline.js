/**
 * Parts Business Finder - Baseline Load Test
 * 
 * This test simulates normal operating load:
 * - 500 concurrent users
 * - 1,000 requests/second target
 * - Duration: 30 minutes
 * 
 * Usage: k6 run k6-baseline.js
 */

import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate, Trend, Counter } from 'k6/metrics';

// Custom metrics
const errorRate = new Rate('errors');
const searchDuration = new Trend('parts_search_duration');
const checkoutDuration = new Trend('checkout_duration');
const partsViewed = new Counter('parts_viewed');

// Test configuration
export const options = {
  stages: [
    { duration: '2m', target: 100 },   // Ramp up to 100 users
    { duration: '3m', target: 500 },   // Ramp up to 500 users
    { duration: '25m', target: 500 },  // Stay at 500 users for 25 minutes
    { duration: '2m', target: 0 },     // Ramp down
  ],
  thresholds: {
    http_req_duration: ['p(95)<500', 'p(99)<2000'],  // P95 < 500ms, P99 < 2s
    errors: ['rate<0.001'],                           // Error rate < 0.1%
    parts_search_duration: ['p(95)<300'],            // Search P95 < 300ms
  },
  ext: {
    loadimpact: {
      projectID: parseInt(__ENV.K6_PROJECT_ID) || 0,
      name: 'Parts Finder - Baseline Test',
    },
  },
};

const BASE_URL = __ENV.BASE_URL || 'https://api.parts-finder.com';

// Sample search terms for realistic test data
const searchTerms = [
  'brake pads',
  'oil filter',
  'spark plugs',
  'air filter',
  'wiper blades',
  'battery',
  'alternator',
  'starter motor',
  'fuel pump',
  'water pump',
  'timing belt',
  'serpentine belt',
  'radiator',
  'thermostat',
  'oxygen sensor',
];

// Sample vehicle makes for filtering
const vehicleMakes = ['Toyota', 'Honda', 'Ford', 'Chevrolet', 'BMW', 'Mercedes', 'Audi'];

// Sample years
const years = ['2020', '2021', '2022', '2023', '2024', '2025'];

// Utility function to get random item from array
function randomItem(array) {
  return array[Math.floor(Math.random() * array.length)];
}

// User scenarios
export default function () {
  const scenario = Math.random();
  
  if (scenario < 0.6) {
    // 60% of users: Browse and search
    browseAndSearch();
  } else if (scenario < 0.85) {
    // 25% of users: View part details
    viewPartDetails();
  } else if (scenario < 0.95) {
    // 10% of users: Add to cart
    addToCart();
  } else {
    // 5% of users: Complete checkout
    completeCheckout();
  }
  
  // Think time between requests
  sleep(Math.random() * 3 + 1); // 1-4 seconds
}

// Scenario: Browse and search for parts
function browseAndSearch() {
  // Homepage
  let res = http.get(`${BASE_URL}/`);
  check(res, {
    'homepage status 200': (r) => r.status === 200,
  });
  errorRate.add(res.status !== 200);
  
  sleep(1);
  
  // Search for parts
  const searchTerm = randomItem(searchTerms);
  const make = randomItem(vehicleMakes);
  const year = randomItem(years);
  
  const searchStart = Date.now();
  res = http.get(`${BASE_URL}/api/v1/parts/search`, {
    params: {
      q: searchTerm,
      make: make,
      year: year,
      limit: 20,
    },
  });
  searchDuration.add(Date.now() - searchStart);
  
  check(res, {
    'search status 200': (r) => r.status === 200,
    'search returns results': (r) => {
      try {
        const body = JSON.parse(r.body);
        return body.results && body.results.length >= 0;
      } catch {
        return false;
      }
    },
  });
  errorRate.add(res.status !== 200);
}

// Scenario: View part details
function viewPartDetails() {
  // Search first
  const searchTerm = randomItem(searchTerms);
  let res = http.get(`${BASE_URL}/api/v1/parts/search`, {
    params: { q: searchTerm, limit: 10 },
  });
  
  if (res.status === 200) {
    try {
      const results = JSON.parse(res.body).results;
      if (results && results.length > 0) {
        const partId = results[0].id;
        
        // View part details
        res = http.get(`${BASE_URL}/api/v1/parts/${partId}`);
        check(res, {
          'part details status 200': (r) => r.status === 200,
        });
        partsViewed.add(1);
        errorRate.add(res.status !== 200);
        
        sleep(2);
        
        // Check availability
        res = http.get(`${BASE_URL}/api/v1/parts/${partId}/availability`);
        check(res, {
          'availability status 200': (r) => r.status === 200,
        });
        errorRate.add(res.status !== 200);
      }
    } catch (e) {
      console.error('Error parsing search results:', e);
    }
  }
}

// Scenario: Add to cart
function addToCart() {
  // Search for a part
  const searchTerm = randomItem(searchTerms);
  let res = http.get(`${BASE_URL}/api/v1/parts/search`, {
    params: { q: searchTerm, limit: 5 },
  });
  
  if (res.status === 200) {
    try {
      const results = JSON.parse(res.body).results;
      if (results && results.length > 0) {
        const partId = results[0].id;
        
        // Add to cart
        res = http.post(
          `${BASE_URL}/api/v1/cart/items`,
          JSON.stringify({
            part_id: partId,
            quantity: 1,
          }),
          {
            headers: { 'Content-Type': 'application/json' },
          }
        );
        
        check(res, {
          'add to cart status 200/201': (r) => r.status === 200 || r.status === 201,
        });
        errorRate.add(res.status !== 200 && res.status !== 201);
      }
    } catch (e) {
      console.error('Error in add to cart:', e);
    }
  }
}

// Scenario: Complete checkout (simulated)
function completeCheckout() {
  const checkoutStart = Date.now();
  
  // Get cart
  let res = http.get(`${BASE_URL}/api/v1/cart`);
  check(res, {
    'get cart status 200': (r) => r.status === 200,
  });
  
  sleep(1);
  
  // Validate checkout (simulated - no actual order)
  res = http.post(
    `${BASE_URL}/api/v1/checkout/validate`,
    JSON.stringify({
      shipping_address: {
        street: '123 Test St',
        city: 'Test City',
        state: 'TS',
        zip: '12345',
      },
    }),
    {
      headers: { 'Content-Type': 'application/json' },
    }
  );
  
  checkoutDuration.add(Date.now() - checkoutStart);
  
  check(res, {
    'checkout validate status 200': (r) => r.status === 200,
  });
  errorRate.add(res.status !== 200);
}

// Setup function - runs once before the test
export function setup() {
  console.log('Starting baseline load test');
  console.log(`Target: ${BASE_URL}`);
  
  // Health check
  const res = http.get(`${BASE_URL}/health`);
  if (res.status !== 200) {
    throw new Error(`Health check failed: ${res.status}`);
  }
  
  return { startTime: Date.now() };
}

// Teardown function - runs once after the test
export function teardown(data) {
  const duration = (Date.now() - data.startTime) / 1000;
  console.log(`Test completed in ${duration} seconds`);
}
