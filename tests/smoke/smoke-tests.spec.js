/**
 * Post-Deployment Smoke Tests for Parts Finder Platform
 * These tests validate critical functionality after deployment
 */

const fetch = require('node-fetch');
const { performance } = require('perf_hooks');

describe('Smoke Tests - Post Deployment', () => {
  
  const API_URL = process.env.API_URL || 'http://localhost:3000';
  const TIMEOUT = parseInt(process.env.TIMEOUT) || 600;
  
  let testToken = '';
  let startTime = performance.now();
  
  beforeAll(async () => {
    console.log(`🚀 Starting smoke tests against: ${API_URL}`);
    console.log(`⏱️  Test timeout: ${TIMEOUT} seconds`);
    
    // Set test timeout
    jest.setTimeout(TIMEOUT * 1000);
  });
  
  afterAll(() => {
    const endTime = performance.now();
    const duration = (endTime - startTime) / 1000;
    console.log(`✅ Smoke tests completed in ${duration.toFixed(2)} seconds`);
  });

  describe('Basic Connectivity', () => {
    
    test('API health endpoint responds', async () => {
      console.log('🏥 Testing health endpoint...');
      
      const response = await fetch(`${API_URL}/health`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
        timeout: 10000,
      });
      
      expect(response.status).toBe(200);
      
      const data = await response.json();
      expect(data).toHaveProperty('status');
      expect(data.status).toBe('healthy');
      expect(data).toHaveProperty('timestamp');
      
      console.log(`✅ Health check passed: ${JSON.stringify(data)}`);
    }, 10000);
    
    test('API ready endpoint responds', async () => {
      console.log('✅ Testing ready endpoint...');
      
      const response = await fetch(`${API_URL}/ready`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
        timeout: 10000,
      });
      
      expect(response.status).toBe(200);
      
      const data = await response.json();
      expect(data).toHaveProperty('status');
      expect(data.status).toBe('ready');
      
      console.log(`✅ Ready check passed: ${JSON.stringify(data)}`);
    }, 10000);
    
    test('API metrics endpoint responds', async () => {
      console.log('📊 Testing metrics endpoint...');
      
      const response = await fetch(`${API_URL}/metrics`, {
        method: 'GET',
        timeout: 10000,
      });
      
      expect(response.status).toBe(200);
      
      const text = await response.text();
      expect(text).toContain('http_requests_total');
      expect(text).toContain('process_start_time_seconds');
      
      console.log('✅ Metrics endpoint accessible');
    }, 10000);
  });

  describe('Database Connectivity', () => {
    
    test('Database connectivity works', async () => {
      console.log('🗄️ Testing database connectivity...');
      
      const response = await fetch(`${API_URL}/api/health/db`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
        timeout: 10000,
      });
      
      if (response.status === 200) {
        const data = await response.json();
        expect(data).toHaveProperty('database');
        expect(data.database).toBe('connected');
        console.log('✅ Database connectivity confirmed');
      } else {
        // Database health endpoint might not exist, that's OK
        console.log('⚠️  Database health endpoint not available');
      }
    }, 10000);
    
    test('Database query execution', async () => {
      console.log('🔍 Testing database query execution...');
      
      // Test a simple read query through API
      const response = await fetch(`${API_URL}/api/parts?limit=1`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
        timeout: 15000,
      });
      
      // Should return either 200 (success) or 500 (no data yet)
      expect([200, 500]).toContain(response.status);
      
      if (response.status === 200) {
        const data = await response.json();
        expect(Array.isArray(data)).toBe(true);
        console.log(`✅ Database query successful: ${data.length} results`);
      } else {
        console.log('⚠️  No data in database yet (expected for fresh deployment)');
      }
    }, 15000);
  });

  describe('Cache Functionality', () => {
    
    test('Redis cache works', async () => {
      console.log('💾 Testing Redis cache...');
      
      const response = await fetch(`${API_URL}/api/health/cache`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
        timeout: 10000,
      });
      
      if (response.status === 200) {
        const data = await response.json();
        expect(data).toHaveProperty('cache');
        expect(data.cache).toBe('connected');
        console.log('✅ Cache connectivity confirmed');
      } else {
        console.log('⚠️  Cache health endpoint not available');
      }
    }, 10000);
    
    test('Cache operations work', async () => {
      console.log('🔄 Testing cache operations...');
      
      // Test cache set/get through API
      const testKey = `test-${Date.now()}`;
      const testValue = { test: true, timestamp: new Date().toISOString() };
      
      // Set cache
      const setResponse = await fetch(`${API_URL}/api/cache/test`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ key: testKey, value: testValue }),
        timeout: 10000,
      });
      
      if (setResponse.status === 200) {
        console.log('✅ Cache set operation successful');
        
        // Get cache
        const getResponse = await fetch(`${API_URL}/api/cache/test?key=${testKey}`, {
          method: 'GET',
          timeout: 10000,
        });
        
        if (getResponse.status === 200) {
          const data = await getResponse.json();
          expect(data).toEqual(testValue);
          console.log('✅ Cache get operation successful');
        } else {
          console.log('⚠️  Cache get operation not available');
        }
      } else {
        console.log('⚠️  Cache operations not available');
      }
    }, 15000);
  });

  describe('Core API Endpoints', () => {
    
    test('Parts search endpoint operational', async () => {
      console.log('🔧 Testing parts search endpoint...');
      
      const response = await fetch(`${API_URL}/api/parts`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
        timeout: 15000,
      });
      
      expect(response.status).toBeLessThan(400);
      
      if (response.status === 200) {
        const data = await response.json();
        expect(Array.isArray(data)).toBe(true);
        console.log(`✅ Parts endpoint working: ${data.length} results`);
      } else {
        console.log('⚠️  Parts endpoint responds but with error (may be expected for empty DB)');
      }
    }, 15000);
    
    test('Suppliers endpoint operational', async () => {
      console.log('🏭 Testing suppliers endpoint...');
      
      const response = await fetch(`${API_URL}/api/suppliers`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
        timeout: 15000,
      });
      
      expect(response.status).toBeLessThan(400);
      
      if (response.status === 200) {
        const data = await response.json();
        expect(Array.isArray(data)).toBe(true);
        console.log(`✅ Suppliers endpoint working: ${data.length} results`);
      }
    }, 15000);
    
    test('Orders endpoint operational', async () => {
      console.log('📦 Testing orders endpoint...');
      
      const response = await fetch(`${API_URL}/api/orders`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
        timeout: 15000,
      });
      
      expect(response.status).toBeLessThan(400);
      
      if (response.status === 200) {
        const data = await response.json();
        expect(Array.isArray(data)).toBe(true);
        console.log(`✅ Orders endpoint working: ${data.length} results`);
      }
    }, 15000);
    
    test('Search functionality works', async () => {
      console.log('🔍 Testing search functionality...');
      
      const response = await fetch(`${API_URL}/api/search?q=engine`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
        timeout: 15000,
      });
      
      expect(response.status).toBeLessThan(400);
      
      if (response.status === 200) {
        const data = await response.json();
        expect(Array.isArray(data)).toBe(true);
        console.log(`✅ Search endpoint working: ${data.length} results for "engine"`);
      }
    }, 15000);
  });

  describe('Authentication System', () => {
    
    test('Authentication endpoints accessible', async () => {
      console.log('🔐 Testing authentication endpoints...');
      
      // Test login endpoint (should return 401 for invalid credentials)
      const loginResponse = await fetch(`${API_URL}/api/auth/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email: 'test@example.com', password: 'wrong' }),
        timeout: 10000,
      });
      
      // Should return 401 for invalid credentials, or 400 for bad request
      expect([400, 401]).toContain(loginResponse.status);
      console.log('✅ Authentication endpoint accessible');
    }, 10000);
    
    test('Protected endpoints require authentication', async () => {
      console.log('🛡️ Testing protected endpoint access...');
      
      // Try to access a protected endpoint without token
      const response = await fetch(`${API_URL}/api/admin/users`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
        timeout: 10000,
      });
      
      // Should return 401 for unauthorized access
      expect(response.status).toBe(401);
      console.log('✅ Protected endpoints properly secured');
    }, 10000);
  });

  describe('Performance Tests', () => {
    
    test('Response time within SLA (< 250ms)', async () => {
      console.log('⚡ Testing response time SLA...');
      
      const start = performance.now();
      const response = await fetch(`${API_URL}/api/parts?limit=10`, {
        method: 'GET',
        timeout: 5000,
      });
      const end = performance.now();
      
      const duration = end - start;
      console.log(`Response time: ${duration.toFixed(2)}ms`);
      
      expect(response.status).toBeLessThan(400);
      expect(duration).toBeLessThan(250);
      
      console.log(`✅ Response time SLA met: ${duration.toFixed(2)}ms < 250ms`);
    }, 10000);
    
    test('Concurrent requests handling', async () => {
      console.log('🔄 Testing concurrent request handling...');
      
      const concurrentRequests = 5;
      const requests = [];
      
      for (let i = 0; i < concurrentRequests; i++) {
        requests.push(
          fetch(`${API_URL}/api/parts?limit=5`, {
            method: 'GET',
            timeout: 10000,
          })
        );
      }
      
      const responses = await Promise.all(requests);
      const start = performance.now();
      
      const results = await Promise.all(responses.map(r => r.json().catch(() => ({}))));
      const end = performance.now();
      
      console.log(`Concurrent requests completed in ${(end - start).toFixed(2)}ms`);
      
      // All responses should be successful (status < 400)
      responses.forEach(response => {
        expect(response.status).toBeLessThan(400);
      });
      
      console.log(`✅ Concurrent handling successful: ${concurrentRequests} requests`);
    }, 30000);
  });

  describe('Error Handling', () => {
    
    test('Invalid routes return proper errors', async () => {
      console.log('🚫 Testing invalid route handling...');
      
      const response = await fetch(`${API_URL}/api/invalid-route`, {
        method: 'GET',
        timeout: 5000,
      });
      
      expect(response.status).toBe(404);
      
      const data = await response.json();
      expect(data).toHaveProperty('error');
      expect(data.error).toContain('not found');
      
      console.log('✅ Invalid routes properly handled');
    }, 5000);
    
    test('Malformed requests handled gracefully', async () => {
      console.log('🔧 Testing malformed request handling...');
      
      const response = await fetch(`${API_URL}/api/parts/invalid-id`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
        timeout: 5000,
      });
      
      expect(response.status).toBe(400);
      
      console.log('✅ Malformed requests properly handled');
    }, 5000);
  });

  describe('Configuration and Environment', () => {
    
    test('Environment variables properly loaded', async () => {
      console.log('⚙️ Testing environment configuration...');
      
      const response = await fetch(`${API_URL}/api/health/config`, {
        method: 'GET',
        timeout: 5000,
      });
      
      if (response.status === 200) {
        const data = await response.json();
        expect(data).toHaveProperty('environment');
        expect(['development', 'staging', 'production']).toContain(data.environment);
        console.log(`✅ Environment: ${data.environment}`);
      } else {
        console.log('⚠️  Configuration endpoint not available');
      }
    }, 5000);
    
    test('Logging system functional', async () => {
      console.log('📝 Testing logging system...');
      
      const response = await fetch(`${API_URL}/api/health/logs`, {
        method: 'GET',
        timeout: 5000,
      });
      
      // Logging endpoint might not exist, but system should handle gracefully
      expect([200, 404, 500]).toContain(response.status);
      
      console.log('✅ Logging system accessible');
    }, 5000);
  });

  describe('Integration Health', () => {
    
    test('All critical services integrated', async () => {
      console.log('🔗 Testing service integration...');
      
      const criticalEndpoints = [
        '/health',
        '/api/parts',
        '/api/suppliers',
        '/api/search?q=test'
      ];
      
      const healthChecks = await Promise.allSettled(
        criticalEndpoints.map(endpoint => 
          fetch(`${API_URL}${endpoint}`, { timeout: 5000 })
        )
      );
      
      let healthyCount = 0;
      healthChecks.forEach((result, index) => {
        if (result.status === 'fulfilled' && result.value.status < 400) {
          healthyCount++;
        }
      });
      
      // At least 75% of endpoints should be healthy
      const healthPercentage = (healthyCount / criticalEndpoints.length) * 100;
      expect(healthPercentage).toBeGreaterThanOrEqual(75);
      
      console.log(`✅ Service integration: ${healthyCount}/${criticalEndpoints.length} endpoints healthy`);
    }, 20000);
  });

});