import { CircuitBreakerConfig } from '../src/types';

export const circuitBreakerConfig: CircuitBreakerConfig = {
  failureThreshold: {
    count: 5,
    percentage: 50,
    window: 60
  },
  resetTimeout: 30,
  states: {
    CLOSED: 'normal operation',
    OPEN: 'fail fast, skip downstream call',
    HALF_OPEN: 'test if service recovered'
  },
  fallback: {
    enabled: true,
    strategy: 'cache'
  }
};

export const serviceBreakers = {
  database: {
    timeout: 2000,
    errorThresholdPercentage: 50,
    resetTimeout: 30000,
    rollingCountTimeout: 10000,
    rollingCountBuckets: 10,
    name: 'DatabaseCircuitBreaker',
    fallback: async () => ({ cached: true, data: null })
  },
  externalApi: {
    timeout: 10000,
    errorThresholdPercentage: 50,
    resetTimeout: 30000,
    rollingCountTimeout: 10000,
    rollingCountBuckets: 10,
    name: 'ExternalApiCircuitBreaker',
    fallback: async () => ({ error: 'Service temporarily unavailable' })
  },
  cache: {
    timeout: 1000,
    errorThresholdPercentage: 75,
    resetTimeout: 10000,
    rollingCountTimeout: 10000,
    rollingCountBuckets: 10,
    name: 'CacheCircuitBreaker',
    fallback: async () => null
  }
};

export default circuitBreakerConfig;
