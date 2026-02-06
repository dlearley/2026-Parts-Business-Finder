import { logger } from './logger.service';
import { httpRequestDurationMicroseconds } from './metrics.service';

export class PerformanceMonitor {
  private static readonly LATENCY_THRESHOLD_MS = 1000;

  static checkLatency(durationInSeconds: number, method: string, path: string) {
    const durationInMs = durationInSeconds * 1000;
    if (durationInMs > this.LATENCY_THRESHOLD_MS) {
      logger.warn('High latency detected', {
        method,
        path,
        durationInMs,
        thresholdInMs: this.LATENCY_THRESHOLD_MS,
      });
    }
  }

  // Simplified anomaly detection logic
  static detectAnomalies(metricName: string, value: number) {
    // This could be more complex, e.g., comparing against moving averages
    // For now, we'll just log if it's exceptionally high
    if (value > 10000) { // arbitrary threshold for demo
        logger.error('Anomaly detected', { metricName, value });
    }
  }
}
