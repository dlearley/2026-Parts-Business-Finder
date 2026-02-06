import client from 'prom-client';
import { register } from './metrics.service';

export const cacheHitMissCounter = new client.Counter({
  name: 'cache_hit_miss_total',
  help: 'Total number of cache hits and misses',
  labelNames: ['result'], // hit, miss
});

export const cacheMemoryUsageGauge = new client.Gauge({
  name: 'cache_memory_usage_bytes',
  help: 'Cache memory usage in bytes',
});

register.registerMetric(cacheHitMissCounter);
register.registerMetric(cacheMemoryUsageGauge);

export class CacheMetricsCollector {
  static trackHit() {
    cacheHitMissCounter.inc({ result: 'hit' });
  }

  static trackMiss() {
    cacheHitMissCounter.inc({ result: 'miss' });
  }

  static updateMemoryUsage(bytes: number) {
    cacheMemoryUsageGauge.set(bytes);
  }
}
