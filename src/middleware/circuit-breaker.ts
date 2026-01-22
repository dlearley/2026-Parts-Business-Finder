import CircuitBreaker from 'opossum';
import { serviceBreakers } from '../../config/circuit-breaker';

export class CircuitBreakerManager {
  private breakers: Map<string, CircuitBreaker>;

  constructor() {
    this.breakers = new Map();
    this.initializeBreakers();
  }

  private initializeBreakers(): void {
    Object.entries(serviceBreakers).forEach(([name, config]) => {
      const breaker = new CircuitBreaker(async (fn: Function, ...args: any[]) => {
        return fn(...args);
      }, config);

      breaker.on('open', () => {
        console.warn(`Circuit breaker ${name} opened`);
      });

      breaker.on('halfOpen', () => {
        console.info(`Circuit breaker ${name} half-open, testing service`);
      });

      breaker.on('close', () => {
        console.info(`Circuit breaker ${name} closed, service recovered`);
      });

      breaker.on('fallback', (result) => {
        console.warn(`Circuit breaker ${name} fallback triggered`);
      });

      this.breakers.set(name, breaker);
    });
  }

  async execute<T>(
    breakerName: string,
    fn: () => Promise<T>,
    fallback?: () => Promise<T>
  ): Promise<T> {
    const breaker = this.breakers.get(breakerName);
    
    if (!breaker) {
      console.warn(`Circuit breaker ${breakerName} not found, executing without protection`);
      return fn();
    }

    try {
      return await breaker.fire(fn);
    } catch (err) {
      if (fallback && breaker.opened) {
        console.log(`Using fallback for ${breakerName}`);
        return fallback();
      }
      throw err;
    }
  }

  getBreaker(name: string): CircuitBreaker | undefined {
    return this.breakers.get(name);
  }

  getStats(name: string): any {
    const breaker = this.breakers.get(name);
    if (!breaker) return null;

    return {
      state: breaker.opened ? 'OPEN' : breaker.halfOpen ? 'HALF_OPEN' : 'CLOSED',
      stats: breaker.stats
    };
  }

  getAllStats(): Record<string, any> {
    const stats: Record<string, any> = {};
    this.breakers.forEach((breaker, name) => {
      stats[name] = this.getStats(name);
    });
    return stats;
  }

  resetBreaker(name: string): void {
    const breaker = this.breakers.get(name);
    if (breaker) {
      breaker.close();
    }
  }

  shutdown(): void {
    this.breakers.forEach(breaker => breaker.shutdown());
    this.breakers.clear();
  }
}

const circuitBreakerManager = new CircuitBreakerManager();

export const withCircuitBreaker = (breakerName: string) => {
  return (target: any, propertyKey: string, descriptor: PropertyDescriptor) => {
    const originalMethod = descriptor.value;

    descriptor.value = async function (...args: any[]) {
      return circuitBreakerManager.execute(
        breakerName,
        () => originalMethod.apply(this, args)
      );
    };

    return descriptor;
  };
};

export default circuitBreakerManager;
