import 'jest-extended';
import dotenv from 'dotenv';

// Load test environment variables
dotenv.config({ path: '.env.test' });

// Global test setup
beforeAll(async () => {
  // Set test environment
  process.env.NODE_ENV = 'test';
  
  // Set up test database if needed
  // await setupTestDatabase();
});

afterAll(async () => {
  // Clean up after all tests
  // await cleanupTestDatabase();
});

// Global test configuration
jest.setTimeout(30000); // 30 seconds timeout

// Mock console methods in test environment
global.console = {
  ...console,
  log: jest.fn(),
  debug: jest.fn(),
  info: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
};

// Mock external dependencies
jest.mock('winston', () => ({
  createLogger: jest.fn(() => ({
    info: jest.fn(),
    error: jest.fn(),
    warn: jest.fn(),
    debug: jest.fn(),
  })),
}));

// Suppress console output during tests unless explicitly enabled
const originalConsoleLog = console.log;
const originalConsoleError = console.error;

beforeEach(() => {
  // Reset all mocks before each test
  jest.clearAllMocks();
  
  // Suppress console output by default
  console.log = jest.fn();
  console.error = jest.fn();
});

afterEach(() => {
  // Restore console methods
  console.log = originalConsoleLog;
  console.error = originalConsoleError;
});

// Helper to enable console output for debugging
export function enableConsoleOutput() {
  console.log = originalConsoleLog;
  console.error = originalConsoleError;
}

// Helper to disable console output
export function disableConsoleOutput() {
  console.log = jest.fn();
  console.error = jest.fn();
}