import { logger } from '../logging/logger';
import { recordRetryAttempt, recordRetrySuccess, recordRetryFailure } from '../metrics/collector';
import config from '@/config';

export interface RetryOptions {
  maxAttempts?: number;
  initialDelay?: number;
  maxDelay?: number;
  backoffFactor?: number;
  jitter?: boolean;
  retryableErrors?: string[];
}

export interface RetryResult<T> {
  success: boolean;
  data?: T;
  error?: Error;
  attempts: number;
  totalDelay: number;
}

export class RetryManager {
  private static instance: RetryManager;

  private constructor() {}

  public static getInstance(): RetryManager {
    if (!RetryManager.instance) {
      RetryManager.instance = new RetryManager();
    }
    return RetryManager.instance;
  }

  /**
   * Execute a function with exponential backoff retry logic
   */
  async execute<T>(
    operation: () => Promise<T>,
    options: RetryOptions = {},
    context: { service?: string; operation?: string } = {}
  ): Promise<RetryResult<T>> {
    const opts: Required<RetryOptions> = {
      maxAttempts: options.maxAttempts || config.RETRY_MAX_ATTEMPTS,
      initialDelay: options.initialDelay || config.RETRY_INITIAL_DELAY,
      maxDelay: options.maxDelay || config.RETRY_MAX_DELAY,
      backoffFactor: options.backoffFactor || 2,
      jitter: options.jitter !== false, // Default to true
      retryableErrors: options.retryableErrors || [
        'ECONNRESET',
        'ENOTFOUND',
        'ECONNREFUSED',
        'ETIMEDOUT',
        'ENETUNREACH',
        'EAI_AGAIN',
        'SERVICE_UNAVAILABLE',
        'INTERNAL_SERVER_ERROR',
        'BAD_GATEWAY',
        'GATEWAY_TIMEOUT'
      ],
    };

    let lastError: Error;
    let totalDelay = 0;
    const startTime = Date.now();

    for (let attempt = 1; attempt <= opts.maxAttempts; attempt++) {
      try {
        recordRetryAttempt(context.service || 'unknown', context.operation || 'unknown');

        // Execute the operation
        const result = await operation();

        if (attempt > 1) {
          recordRetrySuccess(context.service || 'unknown', context.operation || 'unknown');
          logger.info('Retry operation succeeded', {
            service: context.service,
            operation: context.operation,
            attempts: attempt,
            totalDelay,
          });
        }

        return {
          success: true,
          data: result,
          attempts: attempt,
          totalDelay: Date.now() - startTime,
        };
      } catch (error) {
        lastError = error as Error;

        // Check if error is retryable
        if (!this.isRetryableError(lastError, opts.retryableErrors)) {
          logger.warn('Non-retryable error encountered', {
            service: context.service,
            operation: context.operation,
            error: lastError.message,
            errorCode: (lastError as any).code,
          });

          return {
            success: false,
            error: lastError,
            attempts: attempt,
            totalDelay: Date.now() - startTime,
          };
        }

        // Check if this is the last attempt
        if (attempt === opts.maxAttempts) {
          logger.error('Max retry attempts exceeded', {
            service: context.service,
            operation: context.operation,
            attempts: attempt,
            finalError: lastError.message,
          });

          recordRetryFailure(context.service || 'unknown', context.operation || 'unknown', 'max_attempts_exceeded');
          break;
        }

        // Calculate delay for next attempt
        const delay = this.calculateDelay(attempt - 1, opts);
        totalDelay += delay;

        logger.warn('Operation failed, retrying', {
          service: context.service,
          operation: context.operation,
          attempt,
          maxAttempts: opts.maxAttempts,
          delay,
          error: lastError.message,
          errorCode: (lastError as any).code,
        });

        // Wait before next attempt
        await this.sleep(delay);
      }
    }

    return {
      success: false,
      error: lastError!,
      attempts: opts.maxAttempts,
      totalDelay: Date.now() - startTime,
    };
  }

  /**
   * Check if an error is retryable based on error codes or messages
   */
  private isRetryableError(error: Error, retryableErrors: string[]): boolean {
    // Check error code
    const errorCode = (error as any).code;
    if (errorCode && retryableErrors.includes(errorCode)) {
      return true;
    }

    // Check error message for retryable patterns
    const message = error.message.toLowerCase();
    const retryablePatterns = [
      'timeout',
      'connection',
      'network',
      'unavailable',
      'server error',
      'temporary',
      'rate limit',
      'too many requests',
    ];

    return retryablePatterns.some(pattern => message.includes(pattern));
  }

  /**
   * Calculate delay with exponential backoff and optional jitter
   */
  private calculateDelay(attempt: number, options: Required<RetryOptions>): number {
    const baseDelay = options.initialDelay * Math.pow(options.backoffFactor, attempt);
    const cappedDelay = Math.min(baseDelay, options.maxDelay);

    if (!options.jitter) {
      return Math.floor(cappedDelay);
    }

    // Add jitter (±20%)
    const jitter = cappedDelay * 0.2;
    const minDelay = cappedDelay - jitter;
    const maxDelay = cappedDelay + jitter;

    return Math.floor(minDelay + Math.random() * (maxDelay - minDelay));
  }

  /**
   * Sleep for specified milliseconds
   */
  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Decorator function for retry logic
   */
  retry<T>(
    context: { service?: string; operation?: string },
    options: RetryOptions = {}
  ) {
    return (target: any, propertyKey: string, descriptor: PropertyDescriptor) => {
      const originalMethod = descriptor.value;

      descriptor.value = async function (...args: any[]) {
        const retryManager = RetryManager.getInstance();
        const operation = () => originalMethod.apply(this, args);

        return retryManager.execute(operation, options, context);
      };

      return descriptor;
    };
  }

  /**
   * Create a retryable function wrapper
   */
  createRetryable<T>(
    fn: () => Promise<T>,
    context: { service?: string; operation?: string },
    options: RetryOptions = {}
  ): () => Promise<RetryResult<T>> {
    return () => {
      const retryManager = RetryManager.getInstance();
      return retryManager.execute(fn, options, context);
    };
  }
}

// Export singleton instance
export const retryManager = RetryManager.getInstance();

// Decorator for automatic retry
export function Retry(
  service: string,
  operation: string,
  options: RetryOptions = {}
) {
  return function (target: any, propertyKey: string, descriptor: PropertyDescriptor) {
    const originalMethod = descriptor.value;

    descriptor.value = async function (...args: any[]) {
      const retryManager = RetryManager.getInstance();
      const operationFn = () => originalMethod.apply(this, args);
      const result = await retryManager.execute(operationFn, options, { service, operation });

      if (result.success) {
        return result.data;
      } else {
        throw result.error;
      }
    };

    return descriptor;
  };
}

// Utility function for common retry patterns
export const RetryPatterns = {
  // Quick retries for UI interactions
  quick: {
    maxAttempts: 3,
    initialDelay: 100,
    maxDelay: 1000,
    backoffFactor: 2,
  } as RetryOptions,

  // Standard retries for API calls
  standard: {
    maxAttempts: 3,
    initialDelay: 500,
    maxDelay: 5000,
    backoffFactor: 2,
  } as RetryOptions,

  // Long retries for background tasks
  long: {
    maxAttempts: 5,
    initialDelay: 1000,
    maxDelay: 30000,
    backoffFactor: 2,
  } as RetryOptions,

  // Database operation retries
  database: {
    maxAttempts: 3,
    initialDelay: 50,
    maxDelay: 2000,
    backoffFactor: 2,
    retryableErrors: ['ECONNRESET', 'ENOTFOUND', 'ECONNREFUSED', '23505', '08006'],
  } as RetryOptions,
};