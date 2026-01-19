// Jest setup file
import { Logger } from '../utils/logger';

// Configure test environment
process.env.NODE_ENV = 'test';
process.env.LOG_LEVEL = 'error';

// Suppress logging during tests
jest.spyOn(Logger, 'info').mockImplementation();
jest.spyOn(Logger, 'error').mockImplementation();
jest.spyOn(Logger, 'warn').mockImplementation();
jest.spyOn(Logger, 'debug').mockImplementation();
