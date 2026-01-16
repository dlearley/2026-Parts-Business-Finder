import { describe, it, expect } from '@jest/globals';
import { 
  ValidationError,
  AuthenticationError,
  AuthorizationError,
  NotFoundError,
  ConflictError,
  RateLimitError,
  InternalServerError,
  errorHandler,
  asyncHandler,
  notFoundHandler
} from '../middleware/error-handler';

describe('Error Classes', () => {
  describe('ValidationError', () => {
    it('should create ValidationError with correct properties', () => {
      const error = new ValidationError('Invalid input');
      
      expect(error).toBeInstanceOf(Error);
      expect(error.name).toBe('ValidationError');
      expect(error.message).toBe('Invalid input');
      expect(error.statusCode).toBe(400);
      expect(error.isOperational).toBe(true);
    });
  });

  describe('AuthenticationError', () => {
    it('should create AuthenticationError with default message', () => {
      const error = new AuthenticationError();
      
      expect(error).toBeInstanceOf(Error);
      expect(error.name).toBe('AuthenticationError');
      expect(error.message).toBe('Authentication required');
      expect(error.statusCode).toBe(401);
      expect(error.isOperational).toBe(true);
    });

    it('should create AuthenticationError with custom message', () => {
      const error = new AuthenticationError('Custom auth error');
      
      expect(error.message).toBe('Custom auth error');
    });
  });

  describe('AuthorizationError', () => {
    it('should create AuthorizationError with default message', () => {
      const error = new AuthorizationError();
      
      expect(error).toBeInstanceOf(Error);
      expect(error.name).toBe('AuthorizationError');
      expect(error.message).toBe('Insufficient permissions');
      expect(error.statusCode).toBe(403);
      expect(error.isOperational).toBe(true);
    });

    it('should create AuthorizationError with custom message', () => {
      const error = new AuthorizationError('Custom permission error');
      
      expect(error.message).toBe('Custom permission error');
    });
  });

  describe('NotFoundError', () => {
    it('should create NotFoundError with default message', () => {
      const error = new NotFoundError();
      
      expect(error).toBeInstanceOf(Error);
      expect(error.name).toBe('NotFoundError');
      expect(error.message).toBe('Resource not found');
      expect(error.statusCode).toBe(404);
      expect(error.isOperational).toBe(true);
    });

    it('should create NotFoundError with custom message', () => {
      const error = new NotFoundError('Custom not found error');
      
      expect(error.message).toBe('Custom not found error');
    });
  });

  describe('ConflictError', () => {
    it('should create ConflictError with default message', () => {
      const error = new ConflictError();
      
      expect(error).toBeInstanceOf(Error);
      expect(error.name).toBe('ConflictError');
      expect(error.message).toBe('Resource conflict');
      expect(error.statusCode).toBe(409);
      expect(error.isOperational).toBe(true);
    });

    it('should create ConflictError with custom message', () => {
      const error = new ConflictError('Custom conflict error');
      
      expect(error.message).toBe('Custom conflict error');
    });
  });

  describe('RateLimitError', () => {
    it('should create RateLimitError with default message', () => {
      const error = new RateLimitError();
      
      expect(error).toBeInstanceOf(Error);
      expect(error.name).toBe('RateLimitError');
      expect(error.message).toBe('Rate limit exceeded');
      expect(error.statusCode).toBe(429);
      expect(error.isOperational).toBe(true);
    });

    it('should create RateLimitError with custom message', () => {
      const error = new RateLimitError('Custom rate limit error');
      
      expect(error.message).toBe('Custom rate limit error');
    });
  });

  describe('InternalServerError', () => {
    it('should create InternalServerError with default message', () => {
      const error = new InternalServerError();
      
      expect(error).toBeInstanceOf(Error);
      expect(error.name).toBe('InternalServerError');
      expect(error.message).toBe('Internal server error');
      expect(error.statusCode).toBe(500);
      expect(error.isOperational).toBe(false);
    });

    it('should create InternalServerError with custom message', () => {
      const error = new InternalServerError('Custom internal error');
      
      expect(error.message).toBe('Custom internal error');
    });
  });
});

describe('Error Handler Middleware', () => {
  let mockRequest: any;
  let mockResponse: any;
  let mockNext: jest.Mock;

  beforeEach(() => {
    mockRequest = {
      id: 'test-request-id',
      url: '/test',
      method: 'GET',
      ip: '127.0.0.1',
    };
    mockResponse = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn(),
    };
    mockNext = jest.fn();
    
    // Mock console methods to avoid output during tests
    jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('should handle ValidationError', () => {
    const error = new ValidationError('Invalid input');
    
    errorHandler(error, mockRequest, mockResponse, mockNext);
    
    expect(mockResponse.status).toHaveBeenCalledWith(400);
    expect(mockResponse.json).toHaveBeenCalledWith({
      success: false,
      message: 'Invalid input',
      requestId: 'test-request-id',
    });
  });

  it('should handle AuthenticationError', () => {
    const error = new AuthenticationError('Invalid token');
    
    errorHandler(error, mockRequest, mockResponse, mockNext);
    
    expect(mockResponse.status).toHaveBeenCalledWith(401);
    expect(mockResponse.json).toHaveBeenCalledWith({
      success: false,
      message: 'Invalid token',
      requestId: 'test-request-id',
    });
  });

  it('should handle AuthorizationError', () => {
    const error = new AuthorizationError('Access denied');
    
    errorHandler(error, mockRequest, mockResponse, mockNext);
    
    expect(mockResponse.status).toHaveBeenCalledWith(403);
    expect(mockResponse.json).toHaveBeenCalledWith({
      success: false,
      message: 'Access denied',
      requestId: 'test-request-id',
    });
  });

  it('should handle NotFoundError', () => {
    const error = new NotFoundError('Resource not found');
    
    errorHandler(error, mockRequest, mockResponse, mockNext);
    
    expect(mockResponse.status).toHaveBeenCalledWith(404);
    expect(mockResponse.json).toHaveBeenCalledWith({
      success: false,
      message: 'Resource not found',
      requestId: 'test-request-id',
    });
  });

  it('should handle ConflictError', () => {
    const error = new ConflictError('Resource already exists');
    
    errorHandler(error, mockRequest, mockResponse, mockNext);
    
    expect(mockResponse.status).toHaveBeenCalledWith(409);
    expect(mockResponse.json).toHaveBeenCalledWith({
      success: false,
      message: 'Resource already exists',
      requestId: 'test-request-id',
    });
  });

  it('should handle RateLimitError', () => {
    const error = new RateLimitError('Too many requests');
    
    errorHandler(error, mockRequest, mockResponse, mockNext);
    
    expect(mockResponse.status).toHaveBeenCalledWith(429);
    expect(mockResponse.json).toHaveBeenCalledWith({
      success: false,
      message: 'Too many requests',
      requestId: 'test-request-id',
    });
  });

  it('should handle InternalServerError', () => {
    const error = new InternalServerError('Database connection failed');
    
    errorHandler(error, mockRequest, mockResponse, mockNext);
    
    expect(mockResponse.status).toHaveBeenCalledWith(500);
    expect(mockResponse.json).toHaveBeenCalledWith({
      success: false,
      message: 'Internal server error',
      requestId: 'test-request-id',
    });
  });

  it('should hide internal server error details in production', () => {
    process.env.NODE_ENV = 'production';
    
    const error = new Error('Database connection failed');
    (error as any).statusCode = 500;
    
    errorHandler(error, mockRequest, mockResponse, mockNext);
    
    expect(mockResponse.status).toHaveBeenCalledWith(500);
    expect(mockResponse.json).toHaveBeenCalledWith({
      success: false,
      message: 'Internal server error',
      requestId: 'test-request-id',
    });
    
    // Reset environment
    process.env.NODE_ENV = 'test';
  });

  it('should expose error details in development', () => {
    process.env.NODE_ENV = 'development';
    
    const error = new Error('Database connection failed');
    (error as any).statusCode = 500;
    (error as any).stack = 'Error stack trace';
    
    errorHandler(error, mockRequest, mockResponse, mockNext);
    
    expect(mockResponse.status).toHaveBeenCalledWith(500);
    expect(mockResponse.json).toHaveBeenCalledWith({
      success: false,
      message: 'Database connection failed',
      requestId: 'test-request-id',
      stack: 'Error stack trace',
    });
    
    // Reset environment
    process.env.NODE_ENV = 'test';
  });

  it('should use default status code for unknown errors', () => {
    const error = new Error('Unknown error');
    
    errorHandler(error, mockRequest, mockResponse, mockNext);
    
    expect(mockResponse.status).toHaveBeenCalledWith(500);
  });

  it('should use default message for errors without message', () => {
    const error = new Error('');
    
    errorHandler(error, mockRequest, mockResponse, mockNext);
    
    expect(mockResponse.json).toHaveBeenCalledWith(
      expect.objectContaining({
        message: 'Internal server error',
      })
    );
  });
});

describe('Async Handler', () => {
  it('should wrap async function and call next on success', async () => {
    const mockReq = {};
    const mockRes = {};
    const mockNext = jest.fn();
    
    const asyncFunction = asyncHandler(async (req: any, res: any, next: any) => {
      next();
    });
    
    await asyncFunction(mockReq, mockRes, mockNext);
    
    expect(mockNext).toHaveBeenCalledTimes(1);
  });

  it('should wrap async function and pass errors to next', async () => {
    const mockReq = {};
    const mockRes = {};
    const mockNext = jest.fn();
    
    const asyncFunction = asyncHandler(async (req: any, res: any, next: any) => {
      throw new Error('Test error');
    });
    
    await asyncFunction(mockReq, mockRes, mockNext);
    
    expect(mockNext).toHaveBeenCalledTimes(1);
    expect(mockNext).toHaveBeenCalledWith(expect.any(Error));
  });

  it('should handle synchronous functions', () => {
    const mockReq = {};
    const mockRes = {};
    const mockNext = jest.fn();
    
    const syncFunction = asyncHandler((req: any, res: any, next: any) => {
      next();
    });
    
    syncFunction(mockReq, mockRes, mockNext);
    
    expect(mockNext).toHaveBeenCalledTimes(1);
  });
});

describe('Not Found Handler', () => {
  let mockRequest: any;
  let mockResponse: any;

  beforeEach(() => {
    mockRequest = {
      method: 'GET',
      path: '/nonexistent',
      id: 'test-request-id',
    };
    mockResponse = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn(),
    };
  });

  it('should return 404 for non-existent routes', () => {
    notFoundHandler(mockRequest, mockResponse);
    
    expect(mockResponse.status).toHaveBeenCalledWith(404);
    expect(mockResponse.json).toHaveBeenCalledWith({
      success: false,
      message: 'Route GET /nonexistent not found',
      requestId: 'test-request-id',
    });
  });

  it('should include method and path in error message', () => {
    notFoundHandler(mockRequest, mockResponse);
    
    expect(mockResponse.json).toHaveBeenCalledWith(
      expect.objectContaining({
        message: 'Route GET /nonexistent not found',
      })
    );
  });
});