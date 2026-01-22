# Circuit Breaker Pattern Guide

## Overview

The Circuit Breaker pattern prevents cascading failures in distributed systems by detecting failures and preventing requests to failing services. This guide covers implementation, configuration, and best practices for the Parts Finder 2026 platform.

## What is a Circuit Breaker?

A circuit breaker acts like an electrical circuit breaker - it "trips" when detecting too many failures, preventing further requests until the service recovers.

### States

```
        ┌──────────────┐
        │    CLOSED    │ ◄── Normal operation
        │  (Working)   │     All requests pass through
        └──────┬───────┘
               │ Failure threshold exceeded
               │
        ┌──────▼───────┐
        │     OPEN     │ ◄── Fail fast
        │   (Failed)   │     Reject requests immediately
        └──────┬───────┘
               │ After timeout period
               │
        ┌──────▼───────┐
        │  HALF_OPEN   │ ◄── Testing recovery
        │   (Testing)  │     Allow limited requests
        └──────┬───────┘
               │
        ┌──────┴───────┐
        │   Success:   │   Failure:
        │   → CLOSED   │   → OPEN
        └──────────────┘
```

### State Transitions

**CLOSED → OPEN**:
- Triggered when: Failure threshold exceeded
- Example: 5 failures in 60 seconds OR 50% error rate

**OPEN → HALF_OPEN**:
- Triggered after: Reset timeout (e.g., 30 seconds)
- Purpose: Test if service has recovered

**HALF_OPEN → CLOSED**:
- Triggered when: Test requests succeed
- Example: 3 consecutive successes

**HALF_OPEN → OPEN**:
- Triggered when: Test requests fail
- Reset timeout may increase (exponential backoff)

## Configuration

### File: `config/circuit-breaker.ts`

```typescript
export const circuitBreakerConfig = {
  failureThreshold: {
    count: 5,          // Open after 5 failures
    percentage: 50,    // Or 50% error rate
    window: 60         // Within 60 seconds
  },
  resetTimeout: 30,    // Wait 30s before testing recovery
  fallback: {
    enabled: true,
    strategy: 'cache'  // Use cache, default, or error
  }
};
```

### Service-Specific Configurations

**Database Circuit Breaker**:
```typescript
database: {
  timeout: 2000,                    // 2 second timeout
  errorThresholdPercentage: 50,     // Open at 50% errors
  resetTimeout: 30000,              // Test recovery after 30s
  fallback: async () => ({ 
    cached: true, 
    data: await cache.get(key) 
  })
}
```

**External API Circuit Breaker**:
```typescript
externalApi: {
  timeout: 10000,                   // 10 second timeout
  errorThresholdPercentage: 50,     // Open at 50% errors
  resetTimeout: 30000,              // Test recovery after 30s
  fallback: async () => ({ 
    error: 'Service temporarily unavailable' 
  })
}
```

**Cache Circuit Breaker**:
```typescript
cache: {
  timeout: 1000,                    // 1 second timeout
  errorThresholdPercentage: 75,     // Open at 75% errors (more tolerant)
  resetTimeout: 10000,              // Test recovery after 10s
  fallback: async () => null        // Proceed without cache
}
```

## Implementation

### Using Opossum Library

**File**: `src/middleware/circuit-breaker.ts`

```typescript
import CircuitBreaker from 'opossum';

// Create circuit breaker
const breaker = new CircuitBreaker(asyncFunction, {
  timeout: 3000,                    // Call timeout
  errorThresholdPercentage: 50,     // Error threshold
  resetTimeout: 30000               // Recovery test timeout
});

// Event handlers
breaker.on('open', () => {
  console.warn('Circuit breaker opened');
  metrics.increment('circuit_breaker.open');
});

breaker.on('halfOpen', () => {
  console.info('Circuit breaker half-open, testing recovery');
});

breaker.on('close', () => {
  console.info('Circuit breaker closed, service recovered');
  metrics.increment('circuit_breaker.close');
});

// Execute with circuit breaker
const result = await breaker.fire(param1, param2);
```

### Circuit Breaker Manager

```typescript
class CircuitBreakerManager {
  private breakers: Map<string, CircuitBreaker>;

  async execute<T>(
    breakerName: string,
    fn: () => Promise<T>,
    fallback?: () => Promise<T>
  ): Promise<T> {
    const breaker = this.breakers.get(breakerName);
    
    try {
      return await breaker.fire(fn);
    } catch (err) {
      if (fallback && breaker.opened) {
        return fallback();
      }
      throw err;
    }
  }
}
```

### Usage in Application

**Database Queries**:
```typescript
async function getUser(userId: string): Promise<User> {
  return circuitBreakerManager.execute(
    'database',
    async () => {
      return await db.users.findById(userId);
    },
    async () => {
      // Fallback: try cache
      return await cache.get(`user:${userId}`);
    }
  );
}
```

**External API Calls**:
```typescript
async function enrichLead(leadData: Lead): Promise<EnrichedLead> {
  return circuitBreakerManager.execute(
    'externalApi',
    async () => {
      return await externalApi.enrich(leadData);
    },
    async () => {
      // Fallback: return basic data
      return { ...leadData, enriched: false };
    }
  );
}
```

## Fallback Strategies

### 1. Cache Fallback

**Use When**: Data is cacheable and staleness is acceptable

```typescript
fallback: async () => {
  const cached = await cache.get(key);
  if (cached) {
    return { ...cached, fromCache: true };
  }
  throw new Error('No cached data available');
}
```

### 2. Default Value Fallback

**Use When**: A sensible default exists

```typescript
fallback: async () => {
  return {
    data: [],
    total: 0,
    message: 'Using default data due to service unavailability'
  };
}
```

### 3. Degraded Response

**Use When**: Partial functionality is better than none

```typescript
fallback: async () => {
  return {
    basicInfo: getBasicInfo(),
    enrichedInfo: null,
    degraded: true,
    message: 'Enrichment service unavailable'
  };
}
```

### 4. Error Response

**Use When**: Caller must know about the failure

```typescript
fallback: async () => {
  throw new ServiceUnavailableError(
    'Service temporarily unavailable, please retry later'
  );
}
```

### 5. Queue for Later

**Use When**: Request can be processed asynchronously

```typescript
fallback: async () => {
  await queue.add('process-later', { leadId, action });
  return {
    queued: true,
    message: 'Request queued for processing'
  };
}
```

## Monitoring Circuit Breakers

### Metrics to Track

```typescript
interface CircuitBreakerMetrics {
  state: 'CLOSED' | 'OPEN' | 'HALF_OPEN';
  totalRequests: number;
  successfulRequests: number;
  failedRequests: number;
  rejectedRequests: number;      // Rejected when OPEN
  timeouts: number;
  circuitOpenedCount: number;
  circuitClosedCount: number;
  averageResponseTime: number;
  lastFailureTime: Date;
  lastSuccessTime: Date;
}
```

### Prometheus Metrics

```typescript
// Counter for state changes
const circuitBreakerStateChanges = new Counter({
  name: 'circuit_breaker_state_changes_total',
  help: 'Total circuit breaker state changes',
  labelNames: ['breaker_name', 'from_state', 'to_state']
});

// Gauge for current state
const circuitBreakerState = new Gauge({
  name: 'circuit_breaker_state',
  help: 'Current circuit breaker state (0=CLOSED, 1=HALF_OPEN, 2=OPEN)',
  labelNames: ['breaker_name']
});

// Histogram for response times
const circuitBreakerResponseTime = new Histogram({
  name: 'circuit_breaker_response_time_seconds',
  help: 'Circuit breaker response time',
  labelNames: ['breaker_name', 'success'],
  buckets: [0.01, 0.05, 0.1, 0.5, 1, 2, 5]
});
```

### Grafana Dashboard

**Panels**:
1. Circuit Breaker States (by service)
2. Request Success Rate
3. Circuit Open Events Timeline
4. Fallback Usage Rate
5. Response Time Distribution
6. Error Rate by Service

### Alerts

```yaml
- alert: CircuitBreakerOpen
  expr: circuit_breaker_state == 2
  for: 1m
  labels:
    severity: critical
  annotations:
    summary: "Circuit breaker {{ $labels.breaker_name }} is open"
    description: "Service may be down or degraded"

- alert: FrequentCircuitBreakerTrips
  expr: rate(circuit_breaker_state_changes_total{to_state="OPEN"}[5m]) > 0.1
  for: 5m
  labels:
    severity: warning
  annotations:
    summary: "Circuit breaker {{ $labels.breaker_name }} tripping frequently"
    description: "Service experiencing intermittent failures"
```

## Advanced Patterns

### Bulkhead Pattern

**Purpose**: Isolate resources to prevent cascading failures

```typescript
// Separate thread pools for different operations
const leadThreadPool = new ThreadPool({ size: 10 });
const dealThreadPool = new ThreadPool({ size: 10 });
const reportingThreadPool = new ThreadPool({ size: 5 });

// Use circuit breakers with bulkheads
async function processLead(lead: Lead) {
  return leadThreadPool.execute(() => {
    return circuitBreakerManager.execute(
      'database',
      () => db.leads.process(lead)
    );
  });
}
```

### Retry with Circuit Breaker

**Purpose**: Combine retry logic with circuit breaking

```typescript
async function resilientApiCall<T>(
  operation: () => Promise<T>,
  maxRetries: number = 3
): Promise<T> {
  let lastError: Error;
  
  for (let i = 0; i < maxRetries; i++) {
    try {
      return await circuitBreakerManager.execute(
        'externalApi',
        operation
      );
    } catch (err) {
      lastError = err;
      
      // Don't retry if circuit is open
      const breaker = circuitBreakerManager.getBreaker('externalApi');
      if (breaker.opened) {
        break;
      }
      
      // Exponential backoff
      await sleep(Math.pow(2, i) * 100);
    }
  }
  
  throw lastError;
}
```

### Adaptive Timeout

**Purpose**: Adjust timeout based on historical performance

```typescript
class AdaptiveCircuitBreaker {
  private responseTimes: number[] = [];
  
  getTimeout(): number {
    if (this.responseTimes.length === 0) {
      return 3000; // Default 3 seconds
    }
    
    // p99 + 50% buffer
    const p99 = percentile(this.responseTimes, 99);
    return Math.min(p99 * 1.5, 10000); // Max 10 seconds
  }
  
  recordResponseTime(time: number): void {
    this.responseTimes.push(time);
    // Keep only last 1000 measurements
    if (this.responseTimes.length > 1000) {
      this.responseTimes.shift();
    }
  }
}
```

## Testing Circuit Breakers

### Unit Tests

```typescript
describe('CircuitBreaker', () => {
  it('should open after threshold failures', async () => {
    const breaker = new CircuitBreaker(failingFunction, {
      errorThresholdPercentage: 50,
      resetTimeout: 10000
    });
    
    // Trigger failures
    for (let i = 0; i < 10; i++) {
      try {
        await breaker.fire();
      } catch (err) {
        // Expected
      }
    }
    
    expect(breaker.opened).toBe(true);
  });
  
  it('should use fallback when open', async () => {
    const breaker = new CircuitBreaker(failingFunction, {
      errorThresholdPercentage: 50
    });
    
    breaker.fallback(() => 'fallback-value');
    
    // Trip breaker
    // ...
    
    const result = await breaker.fire();
    expect(result).toBe('fallback-value');
  });
});
```

### Integration Tests

```typescript
describe('Database Circuit Breaker', () => {
  it('should fall back to cache when database fails', async () => {
    // Simulate database failure
    mockDatabase.simulateFailure();
    
    // Seed cache
    await cache.set('user:123', { id: '123', name: 'Test' });
    
    // Should use cache fallback
    const user = await getUser('123');
    expect(user).toEqual({ id: '123', name: 'Test', fromCache: true });
  });
});
```

### Load Tests

```javascript
// k6 test to verify circuit breaker behavior
export default function() {
  // Simulate downstream failure
  if (__ITER < 50) {
    const res = http.get('http://api/endpoint');
    check(res, {
      'circuit breaker working': (r) => 
        r.status === 503 || r.status === 200
    });
  }
}
```

## Best Practices

1. **Set appropriate thresholds**: Balance sensitivity vs. stability
2. **Implement fallbacks**: Always have a fallback strategy
3. **Monitor actively**: Track state changes and fallback usage
4. **Test failure scenarios**: Regularly test circuit breaker behavior
5. **Use bulkheads**: Isolate critical resources
6. **Log state changes**: Track when and why breakers open
7. **Alert on open circuits**: Immediate notification for critical services
8. **Graceful degradation**: Maintain partial functionality
9. **Expose metrics**: Make breaker state visible to operators
10. **Document fallback behavior**: Ensure team understands degraded modes

## Troubleshooting

### Circuit Breaker Opening Too Frequently

**Symptoms**: Breaker opens and closes rapidly

**Solutions**:
- Increase failure threshold
- Increase time window
- Implement exponential backoff for reset timeout
- Check if underlying service is unstable

### Circuit Breaker Not Opening

**Symptoms**: Service fails but breaker stays closed

**Solutions**:
- Verify threshold configuration
- Check if errors are being counted
- Ensure timeout is set correctly
- Review error classification

### Fallback Not Working

**Symptoms**: Errors despite fallback configuration

**Solutions**:
- Verify fallback function doesn't throw
- Check fallback dependencies (e.g., cache)
- Ensure fallback is properly registered
- Review fallback logs

## Related Documentation

- [Scaling Architecture](./SCALING-ARCHITECTURE.md)
- [Performance Tuning](./PERFORMANCE-TUNING.md)
- [Caching Strategy](./CACHING-STRATEGY.md)
- [Queue Processing](./QUEUE-PROCESSING.md)
