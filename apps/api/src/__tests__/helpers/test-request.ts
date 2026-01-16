import { Request, Response } from 'express';
import request from 'supertest';

export interface TestRequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  url: string;
  headers?: Record<string, string>;
  data?: any;
  query?: Record<string, any>;
}

export interface TestResponse {
  status: number;
  headers: Record<string, string>;
  body: any;
}

/**
 * Make HTTP request to test server
 */
export async function makeRequest(
  server: any,
  options: TestRequestOptions,
  authToken?: string
): Promise<TestResponse> {
  const {
    method = 'GET',
    url,
    headers = {},
    data,
    query,
  } = options;

  let requestBuilder = request(server)[method.toLowerCase()](url);

  // Add query parameters
  if (query) {
    requestBuilder = requestBuilder.query(query);
  }

  // Add headers
  const finalHeaders = {
    'Content-Type': 'application/json',
    ...headers,
  };

  if (authToken) {
    finalHeaders['Authorization'] = `Bearer ${authToken}`;
  }

  requestBuilder = requestBuilder.set(finalHeaders);

  // Add data for non-GET requests
  if (data && method !== 'GET') {
    requestBuilder = requestBuilder.send(data);
  }

  const response = await requestBuilder;
  
  return {
    status: response.status,
    headers: response.headers,
    body: response.body,
  };
}

/**
 * Create authentication headers
 */
export function createAuthHeaders(token: string): Record<string, string> {
  return {
    'Authorization': `Bearer ${token}`,
    'Content-Type': 'application/json',
  };
}

/**
 * Create test user data
 */
export function createTestUser(overrides: any = {}): any {
  return {
    id: 'test-user-id',
    email: 'test@example.com',
    firstName: 'Test',
    lastName: 'User',
    organizationId: 'test-org-id',
    roles: ['user'],
    permissions: ['user.read'],
    isActive: true,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

/**
 * Create test organization data
 */
export function createTestOrganization(overrides: any = {}): any {
  return {
    id: 'test-org-id',
    name: 'Test Organization',
    description: 'A test organization',
    tier: 'basic',
    status: 'active',
    settings: {},
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

/**
 * Create test part data
 */
export function createTestPart(overrides: any = {}): any {
  return {
    id: 'test-part-id',
    organizationId: 'test-org-id',
    partNumber: 'TEST123',
    name: 'Test Part',
    description: 'A test part',
    category: 'mechanical',
    price: 99.99,
    stock: 50,
    minimumStock: 10,
    supplier: 'Test Supplier',
    specifications: {},
    isActive: true,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

/**
 * Create test business data
 */
export function createTestBusiness(overrides: any = {}): any {
  return {
    id: 'test-business-id',
    organizationId: 'test-org-id',
    name: 'Test Business',
    description: 'A test business',
    type: 'supplier',
    address: {
      street: '123 Test St',
      city: 'Test City',
      state: 'Test State',
      country: 'Test Country',
      postalCode: '12345',
    },
    contact: {
      email: 'contact@testbusiness.com',
      phone: '+1234567890',
    },
    isActive: true,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

/**
 * Wait for a condition to be true
 */
export async function waitFor(
  condition: () => boolean | Promise<boolean>,
  timeoutMs: number = 5000,
  intervalMs: number = 100
): Promise<boolean> {
  const startTime = Date.now();
  
  while (Date.now() - startTime < timeoutMs) {
    if (await condition()) {
      return true;
    }
    await new Promise(resolve => setTimeout(resolve, intervalMs));
  }
  
  return false;
}

/**
 * Sleep for a given duration
 */
export function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Generate random string for testing
 */
export function generateRandomString(length: number = 10): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let result = '';
  for (let i = 0; i < length; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

/**
 * Generate random email for testing
 */
export function generateRandomEmail(): string {
  return `test.${generateRandomString(8)}@example.com`;
}

/**
 * Clean up test data
 */
export async function cleanupTestData(): Promise<void> {
  // TODO: Implement cleanup of test data from database
  // This would involve:
  // 1. Clearing all tables
  // 2. Resetting sequences/auto-increment fields
  // 3. Re-seeding minimal required data
}

/**
 * Check if response contains expected structure
 */
export function expectResponseStructure(response: TestResponse, expectedKeys: string[]): void {
  expect(response.body).toBeDefined();
  expectedKeys.forEach(key => {
    expect(response.body).toHaveProperty(key);
  });
}

/**
 * Check if response is paginated correctly
 */
export function expectPaginatedResponse(response: TestResponse): void {
  expectResponseStructure(response, ['success', 'data', 'pagination', 'requestId']);
  expect(response.body.success).toBe(true);
  expect(response.body.data).toBeInstanceOf(Array);
  expect(response.body.pagination).toHaveProperty('page');
  expect(response.body.pagination).toHaveProperty('limit');
  expect(response.body.pagination).toHaveProperty('total');
  expect(response.body.pagination).toHaveProperty('pages');
  expect(response.body.pagination).toHaveProperty('hasNext');
  expect(response.body.pagination).toHaveProperty('hasPrev');
}

/**
 * Check if response is successful
 */
export function expectSuccessResponse(response: TestResponse, expectedKeys: string[] = []): void {
  expect(response.status).toBeLessThan(400);
  expect(response.body.success).toBe(true);
  expect(response.body).toHaveProperty('requestId');
  expect(response.body).toHaveProperty('timestamp');
  
  if (expectedKeys.length > 0) {
    expectedKeys.forEach(key => {
      expect(response.body).toHaveProperty(key);
    });
  }
}

/**
 * Check if response contains error
 */
export function expectErrorResponse(response: TestResponse): void {
  expect(response.status).toBeGreaterThanOrEqual(400);
  expect(response.body.success).toBe(false);
  expect(response.body).toHaveProperty('message');
  expect(response.body).toHaveProperty('requestId');
  expect(response.body).toHaveProperty('timestamp');
}

/**
 * Check if response is validation error
 */
export function expectValidationError(response: TestResponse): void {
  expect(response.status).toBe(400);
  expectErrorResponse(response);
  expect(response.body).toHaveProperty('errors');
  expect(response.body.errors).toBeInstanceOf(Array);
}