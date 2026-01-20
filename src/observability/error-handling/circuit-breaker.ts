import { logger } from '../logging/logger';
import { recordCircuitBreakerState } from '../metrics/collector';
import config from '@/config';

export type CircuitBreakerState = 'closed' | 'open' | 'half-open';

export interface CircuitBreakerOptions {
  failureThreshold?: number;
  successThreshold?: number;
  timeout?: number;
  resetTimeout?: number;
  monitoringPeriod?: number;
  expectedException?: Error | ((error: Error) => boolean);
}

export interface CircuitBreakerStats {
  state: CircuitBreakerState;
  failures: number;
  successes: number;
  nextAttempt: number;
  totalRequests: number;
  totalFailures: number;
  totalSuccesses: number;
  failureRate: number;
  averageResponseTime: number;
  lastFailureTime?: number;
  lastSuccessTime?: number;
}

export class CircuitBreaker {
  private state: CircuitBreakerState = 'closed';
  private failures = 0;
  private successes = 0;
  private nextAttempt = 0;
  private requestTimes: number[] = [];
  private totalRequests = 0;
  private totalFailures = 0;
  private totalSuccesses = 0;
  private lastFailureTime?: number;
  private lastSuccessTime?: number;
  private readonly serviceName: string;

  private readonly options: Required<CircuitBreakerOptions>;

  constructor(
    serviceName: string,
    operation: string,
    options: CircuitBreakerOptions = {}
  ) {
    this.serviceName = `${serviceName}.${operation}`;
    this.options = {
      failureThreshold: options.failureThreshold || config.CIRCUIT_BREAKER_THRESHOLD,
      successThreshold: options.successThreshold || 2,
      timeout: options.timeout || config.CIRCUIT_BREAKER_TIMEOUT,
      resetTimeout: options.resetTimeout || 30000,
      monitoringPeriod: options.monitoringPeriod || 60000, // 1 minute
      expectedException: options.expectedException || ((error: Error) => true),
    };

    logger.info('Circuit breaker created', {
      service: this.serviceName,
      options: this.options,
    });
  }

  /**
   * Execute an operation through the circuit breaker
   */
  async execute<T>(operation: () => Promise<T>): Promise<T> {
    const startTime = Date.now();

    // Check if we can attempt the operation
    if (!this.canAttempt()) {
      const timeUntilNextAttempt = this.nextAttempt - Date.now();
      const error = new Error(`Circuit breaker is OPEN for ${this.serviceName}. Next attempt in ${timeUntilNextAttempt}ms`);
      (error as any).circuitBreakerOpen = true;
      throw error;
    }

    this.totalRequests++;

    try {
      // Execute the operation
      const result = await operation();
      const responseTime = Date.now() - startTime;

      // Record success
      this.recordSuccess(responseTime);
      logger.debug('Circuit breaker operation succeeded', {
        service: this.serviceName,
        state: this.state,
        responseTime,
        failures: this.failures,
        successes: this.successes,
      });

      return result;
    } catch (error) {
      const responseTime = Date.now() - startTime;
      
      // Check if this is an expected exception
      const isExpected = this.isExpectedException(error as Error);
      if (!isExpected) {
        // Unexpected exceptions don't count as failures
        logger.warn('Circuit breaker operation failed with unexpected exception', {
          service: this.serviceName,
          error: (error as Error).message,
          expected: false,
        });
        throw error;
      }

      // Record failure
      this.recordFailure(responseTime);
      logger.warn('Circuit breaker operation failed', {
        service: this.serviceName,
        state: this.state,
        responseTime,
        failures: this.failures,
        successes: this.successes,
        error: (error as Error).message,
      });

      throw error;
    }
  }

  /**
   * Check if we can attempt the operation based on current state
   */
  private canAttempt(): boolean {
    const now = Date.now();

    switch (this.state) {
      case 'closed':
        return true;

      case 'open':
        if (now >= this.nextAttempt) {
          // Transition to half-open
          this.state = 'half-open';
          this.successes = 0;
          logger.info('Circuit breaker transitioning to HALF-OPEN', {
            service: this.serviceName,
          });
          recordCircuitBreakerState(this.serviceName, 'half-open');
          return true;
        }
        return false;

      case 'half-open':
        return true;

      default:
        return true;
    }
  }

  /**
   * Record a successful operation
   */
  private recordSuccess(responseTime: number): void {
    this.successes++;
    this.totalSuccesses++;
    this.lastSuccessTime = Date.now();
    this.requestTimes.push(responseTime);

    // Keep only recent request times (last 100 requests)
    if (this.requestTimes.length > 100) {
      this.requestTimes.shift();
    }

    // State transitions
    switch (this.state) {
      case 'half-open':
        if (this.successes >= this.options.successThreshold) {
          // Transition to closed
          this.state = 'closed';
          this.failures = 0;
          this.successes = 0;
          logger.info('Circuit breaker transitioning to CLOSED', {
            service: this.serviceName,
          });
          recordCircuitBreakerState(this.serviceName, 'closed');
        }
        break;

      case 'closed':
        // Reset failure count on success in closed state
        this.failures = 0;
        break;
    }
  }

  /**
   * Record a failed operation
   */
  private recordFailure(responseTime: number): void {
    this.failures++;
    this.totalFailures++;
    this.lastFailureTime = Date.now();
    this.requestTimes.push(responseTime);

    // Keep only recent request times (last 100 requests)
    if (this.requestTimes.length > 100) {
      this.requestTimes.shift();
    }

    // State transitions
    switch (this.state) {
      case 'half-open':
        // Transition back to open on first failure in half-open
        this.state = 'open';
        this.nextAttempt = Date.now() + this.options.resetTimeout;
        this.successes = 0;
        logger.warn('Circuit breaker transitioning to OPEN from HALF-OPEN', {
          service: this.serviceName,
          nextAttempt: this.nextAttempt,
        });
        recordCircuitBreakerState(this.serviceName, 'open');
        break;

      case 'closed':
        // Check if failure threshold is reached
        if (this.failures >= this.options.failureThreshold) {
          this.state = 'open';
          this.nextAttempt = Date.now() + this.options.resetTimeout;
          logger.warn('Circuit breaker transitioning to OPEN', {
            service: this.serviceName,
            failures: this.failures,
            threshold: this.options.failureThreshold,
            nextAttempt: this.nextAttempt,
          });
          recordCircuitBreakerState(this.serviceName, 'open');
        }
        break;
    }
  }

  /**
   * Check if an exception is expected (should count as failure)
   */
  private isExpectedException(error: Error): boolean {
    if (this.options.expectedException instanceof Error) {
      return error instanceof this.options.expectedException;
    }

    if (typeof this.options.expectedException === 'function') {
      return this.options.expectedException(error);
    }

    return true; // All exceptions are expected by default
  }

  /**
   * Get current statistics
   */
  getStats(): CircuitBreakerStats {
    const averageResponseTime = this.requestTimes.length > 0
      ? this.requestTimes.reduce((sum, time) => sum + time, 0) / this.requestTimes.length
      : 0;

    const failureRate = this.totalRequests > 0
      ? (this.totalFailures / this.totalRequests) * 100
      : 0;

    return {
      state: this.state,
      failures: this.failures,
      successes: this.successes,
      nextAttempt: this.nextAttempt,
      totalRequests: this.totalRequests,
      totalFailures: this.totalFailures,
      totalSuccesses: this.totalSuccesses,
      failureRate,
      averageResponseTime,
      lastFailureTime: this.lastFailureTime,
      lastSuccessTime: this.lastSuccessTime,
    };
  }

  /**
   * Get current state
   */
  getState(): CircuitBreakerState {
    return this.state;
  }

  /**
   * Manually reset the circuit breaker to closed state
   */
  reset(): void {
    this.state = 'closed';
    this.failures = 0;
    this.successes = 0;
    this.nextAttempt = 0;
    this.requestTimes = [];
    this.lastFailureTime = undefined;
    this.lastSuccessTime = undefined;

    logger.info('Circuit breaker manually reset to CLOSED', {
      service: this.serviceName,
    });

    recordCircuitBreakerState(this.serviceName, 'closed');
  }

  /**
   * Force the circuit breaker to open state
   */
  forceOpen(): void {
    this.state = 'open';
    this.nextAttempt = Date.now() + this.options.resetTimeout;

    logger.warn('Circuit breaker manually forced to OPEN', {
      service: this.serviceName,
      nextAttempt: this.nextAttempt,
    });

    recordCircuitBreakerState(this.serviceName, 'open');
  }

  /**
   * Force the circuit breaker to closed state
   */
  forceClosed(): void {
    this.state = 'closed';
    this.failures = 0;
    this.successes = 0;
    this.nextAttempt = 0;

    logger.info('Circuit breaker manually forced to CLOSED', {
      service: this.serviceName,
    });

    recordCircuitBreakerState(this.serviceName, 'closed');
  }
}

export class CircuitBreakerRegistry {
  private static instance: CircuitBreakerRegistry;
  private breakers = new Map<string, CircuitBreaker>();

  private constructor() {}

  public static getInstance(): CircuitBreakerRegistry {
    if (!CircuitBreakerRegistry.instance) {
      CircuitBreakerRegistry.instance = new CircuitBreakerRegistry();
    }
    return CircuitBreakerRegistry.instance;
  }

  /**
   * Get or create a circuit breaker for a service operation
   */
  getBreaker(serviceName: string, operation: string, options?: CircuitBreakerOptions): CircuitBreaker {
    const key = `${serviceName}.${operation}`;
    
    if (!this.breakers.has(key)) {
      this.breakers.set(key, new CircuitBreaker(serviceName, operation, options));
      logger.info('Circuit breaker created', {
        service: key,
        options: options || {},
      });
    }

    return this.breakers.get(key)!;
  }

  /**
   * Get all circuit breakers
   */
  getAllBreakers(): CircuitBreaker[] {
    return Array.from(this.breakers.values());
  }

  /**
   * Get circuit breaker by key
   */
  getBreakerByKey(key: string): CircuitBreaker | undefined {
    return this.breakers.get(key);
  }

  /**
   * Remove a circuit breaker
   */
  removeBreaker(serviceName: string, operation: string): boolean {
    const key = `${serviceName}.${operation}`;
    const removed = this.breakers.delete(key);
    
    if (removed) {
      logger.info('Circuit breaker removed', {
        service: key,
      });
    }

    return removed;
  }

  /**
   * Get statistics for all circuit breakers
   */
  getAllStats(): Record<string, CircuitBreakerStats> {
    const stats: Record<string, CircuitBreakerStats> = {};
    
    for (const [key, breaker] of this.breakers) {
      stats[key] = breaker.getStats();
    }

    return stats;
  }

  /**
   * Reset all circuit breakers
   */
  resetAll(): void {
    for (const breaker of this.breakers.values()) {
      breaker.reset();
    }

    logger.info('All circuit breakers reset');
  }

  /**
   * Get aggregated statistics
   */
  getAggregatedStats(): {
    totalBreakers: number;
    stateDistribution: Record<CircuitBreakerState, number>;
    totalRequests: number;
    totalFailures: number;
    totalSuccesses: number;
    averageFailureRate: number;
  } {
    const allStats = this.getAllStats();
    const states = { 'closed': 0, 'open': 0, 'half-open': 0 };
    let totalRequests = 0;
    let totalFailures = 0;
    let totalSuccesses = 0;

    for (const stats of Object.values(allStats)) {
      states[stats.state]++;
      totalRequests += stats.totalRequests;
      totalFailures += stats.totalFailures;
      totalSuccesses += stats.totalSuccesses;
    }

    const averageFailureRate = totalRequests > 0
      ? (totalFailures / totalRequests) * 100
      : 0;

    return {
      totalBreakers: this.breakers.size,
      stateDistribution: states,
      totalRequests,
      totalFailures,
      totalSuccesses,
      averageFailureRate,
    };
  }
}

// Export singleton instance
export const circuitBreakerRegistry = CircuitBreakerRegistry.getInstance();

// Decorator for automatic circuit breaker protection
export function CircuitBreaker(
  serviceName: string,
  operation: string,
  options?: CircuitBreakerOptions
) {
  return function (target: any, propertyKey: string, descriptor: PropertyDescriptor) {
    const originalMethod = descriptor.value;

    descriptor.value = async function (...args: any[]) {
      const breaker = circuitBreakerRegistry.getBreaker(serviceName, operation, options);
      
      try {
        const result = await breaker.execute(() => originalMethod.apply(this, args));
        return result;
      } catch (error) {
        // Add circuit breaker context to error
        const cbError = error as Error;
        if (!(cbError as any).circuitBreakerOpen) {
          (cbError as any).circuitBreakerContext = {
            service: serviceName,
            operation,
            state: breaker.getState(),
            stats: breaker.getStats(),
          };
        }
        throw cbError;
      }
    };

    return descriptor;
  };
}