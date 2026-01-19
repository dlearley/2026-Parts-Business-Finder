import { db } from '../database/connection';
import { redis } from '../cache/redis';
import { Logger } from '../utils/logger';
import {
  MetricSnapshot,
  MetricAggregate,
  MetricQuery,
  MetricDataPoint,
  TrendingMetric,
  AggregationType,
  TimeBucket,
} from '../types/analytics.types';
import { subDays, subMonths, format, startOfDay, endOfDay } from 'date-fns';

export class MetricsService {
  /**
   * Record a metric snapshot
   */
  async recordMetric(
    metricKey: string,
    value: number,
    dimensions: Record<string, any> = {},
    tags: Record<string, any> = {},
    organizationId?: string,
    userId?: string
  ): Promise<void> {
    const snapshot: MetricSnapshot = {
      snapshot_id: this.generateId(),
      metric_key: metricKey,
      metric_value: value,
      dimension_values: dimensions,
      tags,
      timestamp: new Date(),
      organization_id: organizationId,
      user_id: userId,
    };

    await db.query(
      `INSERT INTO metrics_snapshots (
        snapshot_id, metric_key, metric_value, dimension_values, 
        tags, timestamp, organization_id, user_id
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [
        snapshot.snapshot_id,
        snapshot.metric_key,
        snapshot.metric_value,
        JSON.stringify(snapshot.dimension_values),
        JSON.stringify(snapshot.tags),
        snapshot.timestamp,
        snapshot.organization_id,
        snapshot.user_id,
      ]
    );

    // Cache the metric
    const cacheKey = this.getMetricCacheKey(metricKey, dimensions);
    await redis.setJSON(cacheKey, snapshot, 60); // 1 minute cache

    Logger.debug('Metric recorded', { metricKey, value, dimensions });
  }

  /**
   * Record multiple metrics in batch
   */
  async recordMetricsBatch(metrics: Array<{
    metricKey: string;
    value: number;
    dimensions?: Record<string, any>;
    tags?: Record<string, any>;
    organizationId?: string;
    userId?: string;
  }>): Promise<void> {
    const values = metrics.map((m) => [
      this.generateId(),
      m.metricKey,
      m.value,
      JSON.stringify(m.dimensions || {}),
      JSON.stringify(m.tags || {}),
      m.organizationId,
      m.userId,
    ]);

    await db.query(
      `INSERT INTO metrics_snapshots (
        snapshot_id, metric_key, metric_value, dimension_values, 
        tags, timestamp, organization_id, user_id
      ) SELECT * FROM unnest($1::uuid[], $2::text[], $3::float8[], $4::jsonb[], 
        $5::jsonb[], $6::uuid[], $7::uuid[])`,
      [
        values.map((v) => v[0]),
        values.map((v) => v[1]),
        values.map((v) => v[2]),
        values.map((v) => v[3]),
        values.map((v) => v[4]),
        values.map((v) => v[5]),
        values.map((v) => v[6]),
      ]
    );

    Logger.info('Batch metrics recorded', { count: metrics.length });
  }

  /**
   * Query metrics with filters and aggregations
   */
  async queryMetrics(query: MetricQuery): Promise<MetricDataPoint[]> {
    const cacheKey = this.getQueryCacheKey(query);
    const cached = await redis.getJSON<MetricDataPoint[]>(cacheKey);

    if (cached) {
      return cached;
    }

    const { metric_key, time_range, dimensions, filters, aggregation_type, time_bucket } = query;

    let sql = `
      SELECT 
        time_bucket('${time_bucket || 'hour'}', timestamp) as time_bucket,
        metric_key,
        dimension_values,
    `;

    // Apply aggregation
    switch (aggregation_type || 'avg') {
      case 'sum':
        sql += 'SUM(metric_value) as value\n';
        break;
      case 'count':
        sql += 'COUNT(*) as value\n';
        break;
      case 'min':
        sql += 'MIN(metric_value) as value\n';
        break;
      case 'max':
        sql += 'MAX(metric_value) as value\n';
        break;
      default:
        sql += 'AVG(metric_value) as value\n';
    }

    sql += `
      FROM metrics_snapshots
      WHERE metric_key = $1
        AND timestamp >= $2
        AND timestamp <= $3
    `;

    const params: any[] = [metric_key, time_range.start, time_range.end];
    let paramIndex = 4;

    // Apply dimension filters
    if (dimensions && dimensions.length > 0) {
      sql += ` AND dimension_values ?| $${paramIndex}`;
      params.push(dimensions);
      paramIndex++;
    }

    // Apply property filters
    if (filters) {
      for (const [key, value] of Object.entries(filters)) {
        sql += ` AND dimension_values->>'${key}' = $${paramIndex}`;
        params.push(value);
        paramIndex++;
      }
    }

    sql += ` GROUP BY time_bucket, metric_key, dimension_values ORDER BY time_bucket ASC`;

    const result = await db.query(sql, params);

    const dataPoints: MetricDataPoint[] = result.rows.map((row: any) => ({
      timestamp: new Date(row.time_bucket),
      value: parseFloat(row.value),
      dimensions: row.dimension_values,
    }));

    // Cache for 1 minute
    await redis.setJSON(cacheKey, dataPoints, 60);

    return dataPoints;
  }

  /**
   * Get current metric value
   */
  async getCurrentMetricValue(
    metricKey: string,
    dimensions?: Record<string, any>
  ): Promise<number | null> {
    const cacheKey = this.getMetricCacheKey(metricKey, dimensions);
    const cached = await redis.getJSON<MetricSnapshot>(cacheKey);

    if (cached) {
      return cached.metric_value;
    }

    let sql = `
      SELECT metric_value 
      FROM metrics_snapshots 
      WHERE metric_key = $1 
    `;

    const params: any[] = [metricKey];
    let paramIndex = 2;

    if (dimensions) {
      for (const [key, value] of Object.entries(dimensions)) {
        sql += ` AND dimension_values->>'${key}' = $${paramIndex}`;
        params.push(value);
        paramIndex++;
      }
    }

    sql += ` ORDER BY timestamp DESC LIMIT 1`;

    const result = await db.query(sql, params);

    return result.rows.length > 0 ? result.rows[0].metric_value : null;
  }

  /**
   * Get trending metrics with comparison to previous period
   */
  async getTrendingMetric(
    metricKey: string,
    currentRange: { start: Date; end: Date },
    previousRange?: { start: Date; end: Date }
  ): Promise<TrendingMetric> {
    const prevRange = previousRange || {
      start: subDays(currentRange.start, (currentRange.end.getTime() - currentRange.start.getTime()) / (1000 * 60 * 60 * 24)),
      end: subDays(currentRange.end, (currentRange.end.getTime() - currentRange.start.getTime()) / (1000 * 60 * 60 * 24)),
    };

    const [currentData, previousData] = await Promise.all([
      this.getAggregatedValue(metricKey, currentRange.start, currentRange.end),
      this.getAggregatedValue(metricKey, prevRange.start, prevRange.end),
    ]);

    const currentValue = currentData || 0;
    const previousValue = previousData || 0;
    const changePercent = previousValue !== 0 ? ((currentValue - previousValue) / previousValue) * 100 : 0;

    let trend: 'up' | 'down' | 'stable' = 'stable';
    if (changePercent > 5) trend = 'up';
    else if (changePercent < -5) trend = 'down';

    const dataPoints = await this.queryMetrics({
      metric_key: metricKey,
      time_range: currentRange,
      aggregation_type: 'sum',
      time_bucket: 'day',
    });

    return {
      metric_key: metricKey,
      current_value: currentValue,
      previous_value: previousValue,
      change_percent: Math.round(changePercent * 100) / 100,
      trend,
      data_points: dataPoints,
    };
  }

  /**
   * Get multiple metrics at once
   */
  async getMetricsBulk(
    queries: MetricQuery[]
  ): Promise<Record<string, MetricDataPoint[]>> {
    const results: Record<string, MetricDataPoint[]> = {};

    await Promise.all(
      queries.map(async (query) => {
        results[query.metric_key] = await this.queryMetrics(query);
      })
    );

    return results;
  }

  /**
   * Get aggregate metrics by dimensions
   */
  async getMetricsByDimension(
    metricKey: string,
    dimension: string,
    startDate: Date,
    endDate: Date,
    aggregationType: AggregationType = 'sum'
  ): Promise<Array<{ dimension_value: string; value: number }>> {
    const cacheKey = `metrics:${metricKey}:${dimension}:${format(startDate, 'yyyy-MM-dd')}:${format(endDate, 'yyyy-MM-dd')}:${aggregationType}`;
    const cached = await redis.getJSON<Array<{ dimension_value: string; value: number }>>(cacheKey);

    if (cached) {
      return cached;
    }

    let sql = `
      SELECT 
        dimension_values->>'${dimension}' as dimension_value,
    `;

    switch (aggregationType) {
      case 'sum':
        sql += 'SUM(metric_value) as value\n';
        break;
      case 'count':
        sql += 'COUNT(*) as value\n';
        break;
      case 'min':
        sql += 'MIN(metric_value) as value\n';
        break;
      case 'max':
        sql += 'MAX(metric_value) as value\n';
        break;
      default:
        sql += 'AVG(metric_value) as value\n';
    }

    sql += `
      FROM metrics_snapshots
      WHERE metric_key = $1
        AND timestamp >= $2
        AND timestamp <= $3
        AND dimension_values ? $4
      GROUP BY dimension_values->>'${dimension}'
      ORDER BY value DESC
    `;

    const result = await db.query(sql, [metricKey, startDate, endDate, dimension]);

    const data = result.rows.map((row: any) => ({
      dimension_value: row.dimension_value,
      value: parseFloat(row.value),
    }));

    await redis.setJSON(cacheKey, data, 300); // 5 minute cache

    return data;
  }

  /**
   * Pre-aggregate metrics for performance
   */
  async aggregateMetrics(
    metricKey: string,
    timeBucket: TimeBucket,
    aggregationType: AggregationType,
    startDate: Date,
    endDate: Date
  ): Promise<void> {
    const startTime = performance.now();

    let sql = `
      INSERT INTO metrics_aggregates (
        aggregate_id, metric_key, aggregation_type, dimension_values,
        time_bucket, start_time, end_time, value, count
      )
      SELECT 
        gen_random_uuid(),
        $1 as metric_key,
        $2 as aggregation_type,
        dimension_values,
        $3 as time_bucket,
        time_bucket($3, timestamp) as start_time,
        time_bucket($3, timestamp) + '1 ' || $3 as end_time,
    `;

    switch (aggregationType) {
      case 'sum':
        sql += 'SUM(metric_value)::float8 as value,\n';
        break;
      case 'count':
        sql += 'COUNT(*)::float8 as value,\n';
        break;
      case 'min':
        sql += 'MIN(metric_value)::float8 as value,\n';
        break;
      case 'max':
        sql += 'MAX(metric_value)::float8 as value,\n';
        break;
      default:
        sql += 'AVG(metric_value)::float8 as value,\n';
    }

    sql += `
        COUNT(*) as count
      FROM metrics_snapshots
      WHERE metric_key = $1
        AND timestamp >= $4
        AND timestamp <= $5
      GROUP BY dimension_values, time_bucket
      ON CONFLICT (metric_key, aggregation_type, dimension_values, time_bucket, start_time, end_time)
      DO UPDATE SET
        value = EXCLUDED.value,
        count = EXCLUDED.count,
        last_updated = NOW()
    `;

    await db.query(sql, [metricKey, aggregationType, timeBucket, startDate, endDate]);

    const duration = Math.round(performance.now() - startTime);
    Logger.info('Metrics aggregated', { metricKey, timeBucket, duration });
  }

  /**
   * Get pre-aggregated metric
   */
  async getAggregatedMetric(
    metricKey: string,
    startDate: Date,
    endDate: Date,
    aggregationType: AggregationType = 'sum',
    timeBucket: TimeBucket = 'day'
  ): Promise<MetricDataPoint[]> {
    const result = await db.query(
      `SELECT 
        start_time as timestamp,
        value,
        dimension_values as dimensions
       FROM metrics_aggregates
       WHERE metric_key = $1
         AND aggregation_type = $2
         AND time_bucket = $3
         AND start_time >= $4
         AND end_time <= $5
       ORDER BY start_time ASC`,
      [metricKey, aggregationType, timeBucket, startDate, endDate]
    );

    return result.rows.map((row: any) => ({
      timestamp: new Date(row.timestamp),
      value: row.value,
      dimensions: row.dimensions,
    }));
  }

  /**
   * Get all metrics keys
   */
  async getMetricKeys(limit: number = 100): Promise<string[]> {
    const result = await db.query<{ metric_key: string }>(
      `SELECT DISTINCT metric_key 
       FROM metrics_snapshots 
       ORDER BY metric_key 
       LIMIT $1`,
      [limit]
    );

    return result.rows.map((row) => row.metric_key);
  }

  /**
   * Get aggregated value for a time range
   */
  private async getAggregatedValue(
    metricKey: string,
    startDate: Date,
    endDate: Date,
    aggregationType: AggregationType = 'sum'
  ): Promise<number | null> {
    let sql = `SELECT `;

    switch (aggregationType) {
      case 'sum':
        sql += 'SUM(metric_value) as value\n';
        break;
      case 'count':
        sql += 'COUNT(*) as value\n';
        break;
      case 'min':
        sql += 'MIN(metric_value) as value\n';
        break;
      case 'max':
        sql += 'MAX(metric_value) as value\n';
        break;
      default:
        sql += 'AVG(metric_value) as value\n';
    }

    sql += `
      FROM metrics_snapshots
      WHERE metric_key = $1
        AND timestamp >= $2
        AND timestamp <= $3
    `;

    const result = await db.query(sql, [metricKey, startDate, endDate]);

    return result.rows[0]?.value || null;
  }

  /**
   * Generate cache key for metric
   */
  private getMetricCacheKey(metricKey: string, dimensions?: Record<string, any>): string {
    const dimStr = dimensions ? JSON.stringify(dimensions) : '';
    return `metric:${metricKey}:${Buffer.from(dimStr).toString('base64')}`;
  }

  /**
   * Generate cache key for query
   */
  private getQueryCacheKey(query: MetricQuery): string {
    return `query:${JSON.stringify(query)}`;
  }

  /**
   * Generate UUID
   */
  private generateId(): string {
    return require('crypto').randomBytes(16).toString('hex');
  }
}

export const metricsService = new MetricsService();
