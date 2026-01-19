import { describe, it, expect, beforeAll, afterAll } from '@jest/globals';
import { metricsService } from '../../services/metrics.service';
import { db } from '../../database/connection';

describe('MetricsService', () => {
  beforeAll(async () => {
    // Setup test database connection
    await db.query('CREATE TABLE IF NOT EXISTS test_metrics (id SERIAL PRIMARY KEY, value NUMERIC, timestamp TIMESTAMP)');
  });

  afterAll(async () => {
    // Cleanup
    await db.query('DROP TABLE IF EXISTS test_metrics');
    await db.end();
  });

  describe('recordMetric', () => {
    it('should record a metric successfully', async () => {
      const metricKey = 'test_metric';
      const value = 123.45;

      await metricsService.recordMetric(metricKey, value);

      // Verify metric was recorded
      const currentValue = await metricsService.getCurrentMetricValue(metricKey);
      expect(currentValue).toBe(value);
    });

    it('should record metrics with dimensions', async () => {
      const metricKey = 'dimensional_metric';
      const value = 100;
      const dimensions = { category: 'test', type: 'sample' };

      await metricsService.recordMetric(metricKey, value, dimensions);

      const currentValue = await metricsService.getCurrentMetricValue(metricKey, dimensions);
      expect(currentValue).toBe(value);
    });
  });

  describe('getCurrentMetricValue', () => {
    it('should return null for non-existent metric', async () => {
      const value = await metricsService.getCurrentMetricValue('non_existent_metric');
      expect(value).toBeNull();
    });

    it('should return the latest value for existing metric', async () => {
      const metricKey = 'latest_value_test';
      const value1 = 50;
      const value2 = 100;

      await metricsService.recordMetric(metricKey, value1);
      await new Promise(resolve => setTimeout(resolve, 10)); // Small delay
      await metricsService.recordMetric(metricKey, value2);

      const latestValue = await metricsService.getCurrentMetricValue(metricKey);
      expect(latestValue).toBe(value2);
    });
  });
});
