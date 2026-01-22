import { performance } from 'perf_hooks';
import { EventEmitter } from 'events';

export interface PerformanceEntry {
  name: string;
  duration: number;
  timestamp: number;
  metadata?: Record<string, any>;
}

export class PerformanceMonitor extends EventEmitter {
  private measurements: Map<string, number[]>;
  private startTimes: Map<string, number>;

  constructor() {
    super();
    this.measurements = new Map();
    this.startTimes = new Map();
  }

  start(name: string): void {
    this.startTimes.set(name, performance.now());
  }

  end(name: string, metadata?: Record<string, any>): number {
    const startTime = this.startTimes.get(name);
    if (!startTime) {
      console.warn(`No start time found for measurement: ${name}`);
      return 0;
    }

    const duration = performance.now() - startTime;
    this.startTimes.delete(name);

    if (!this.measurements.has(name)) {
      this.measurements.set(name, []);
    }
    this.measurements.get(name)!.push(duration);

    const entry: PerformanceEntry = {
      name,
      duration,
      timestamp: Date.now(),
      metadata
    };

    this.emit('measurement', entry);

    if (duration > 1000) {
      this.emit('slowOperation', entry);
    }

    return duration;
  }

  measure<T>(name: string, fn: () => T): T;
  measure<T>(name: string, fn: () => Promise<T>): Promise<T>;
  measure<T>(name: string, fn: () => T | Promise<T>): T | Promise<T> {
    this.start(name);
    
    try {
      const result = fn();
      
      if (result instanceof Promise) {
        return result.then(
          (value) => {
            this.end(name);
            return value;
          },
          (error) => {
            this.end(name, { error: error.message });
            throw error;
          }
        );
      }
      
      this.end(name);
      return result;
    } catch (error) {
      this.end(name, { error: (error as Error).message });
      throw error;
    }
  }

  getStats(name: string): {
    count: number;
    min: number;
    max: number;
    avg: number;
    p50: number;
    p95: number;
    p99: number;
  } | null {
    const measurements = this.measurements.get(name);
    if (!measurements || measurements.length === 0) {
      return null;
    }

    const sorted = [...measurements].sort((a, b) => a - b);
    const count = sorted.length;

    return {
      count,
      min: sorted[0],
      max: sorted[count - 1],
      avg: sorted.reduce((a, b) => a + b, 0) / count,
      p50: sorted[Math.floor(count * 0.5)],
      p95: sorted[Math.floor(count * 0.95)],
      p99: sorted[Math.floor(count * 0.99)]
    };
  }

  getAllStats(): Record<string, ReturnType<typeof this.getStats>> {
    const stats: Record<string, ReturnType<typeof this.getStats>> = {};
    for (const name of this.measurements.keys()) {
      stats[name] = this.getStats(name);
    }
    return stats;
  }

  reset(name?: string): void {
    if (name) {
      this.measurements.delete(name);
      this.startTimes.delete(name);
    } else {
      this.measurements.clear();
      this.startTimes.clear();
    }
  }

  getEventLoopLag(): number {
    const start = performance.now();
    return new Promise<number>((resolve) => {
      setImmediate(() => {
        const lag = performance.now() - start;
        resolve(lag);
      });
    }) as any;
  }

  monitorEventLoop(interval: number = 1000, callback?: (lag: number) => void): NodeJS.Timer {
    return setInterval(() => {
      const start = performance.now();
      setImmediate(() => {
        const lag = performance.now() - start;
        
        if (lag > 100) {
          console.warn(`Event loop lag detected: ${lag.toFixed(2)}ms`);
        }
        
        if (callback) {
          callback(lag);
        }
        
        this.emit('eventLoopLag', lag);
      });
    }, interval);
  }
}

export const performanceMonitor = new PerformanceMonitor();

export function timed(target: any, propertyKey: string, descriptor: PropertyDescriptor) {
  const originalMethod = descriptor.value;
  const methodName = `${target.constructor.name}.${propertyKey}`;

  descriptor.value = async function (...args: any[]) {
    return performanceMonitor.measure(methodName, () => originalMethod.apply(this, args));
  };

  return descriptor;
}

export function trackMemory(): NodeJS.Timer {
  return setInterval(() => {
    const usage = process.memoryUsage();
    const formatted = {
      rss: `${Math.round(usage.rss / 1024 / 1024)}MB`,
      heapTotal: `${Math.round(usage.heapTotal / 1024 / 1024)}MB`,
      heapUsed: `${Math.round(usage.heapUsed / 1024 / 1024)}MB`,
      external: `${Math.round(usage.external / 1024 / 1024)}MB`,
      arrayBuffers: `${Math.round(usage.arrayBuffers / 1024 / 1024)}MB`
    };
    
    console.log('Memory usage:', formatted);
    performanceMonitor.emit('memoryUsage', usage);
  }, 30000);
}

export default performanceMonitor;
