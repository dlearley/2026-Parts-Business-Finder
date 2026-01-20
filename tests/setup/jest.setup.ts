import { beforeAll, afterAll, beforeEach, afterEach } from '@jest/globals';

// Global test setup
beforeAll(async () => {
  // Setup global test environment
  process.env.NODE_ENV = 'test';
  process.env.LOG_LEVEL = 'error';
});

afterAll(async () => {
  // Cleanup global test environment
});

beforeEach(async () => {
  // Reset test state before each test
  jest.clearAllMocks();
});

afterEach(async () => {
  // Cleanup after each test
});
