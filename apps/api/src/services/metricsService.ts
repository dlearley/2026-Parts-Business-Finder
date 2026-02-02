import { clickhouse } from '../db/clickhouse.js';
import { redis } from '../db/redis.js';
import { logger } from '../utils/logger.js';
import { AppError } from '../middleware/errorHandler.js';
import { config } from '../config/config.js';

export interface MetricQuery {
  start_date: Date;
  end_date: Date;
  granularity: 'hourly' | 'daily' | 'weekly' | 'monthly';
  filters?: Record<string, any>;
}

export interface MetricResult {
  metric_key: string;
  data: any[];
  metadata: {
    unit: string;
    format: string;
    trend?: number;
    description: string;
  };
}

class MetricsService {
  private cacheKeyPrefix = 'metrics:';

  async getMetric(metricKey: string, query: MetricQuery): Promise<MetricResult> {
    const cacheKey = this.buildCacheKey(metricKey, query);
    
    // Try cache first
    const cached = await redis.get<MetricResult>(cacheKey);
    if (cached) {
      logger.debug('Metrics cache hit', { metricKey, cacheKey });
      return cached;
    }

    // Execute query based on metric key
    const result = await this.executeMetricQuery(metricKey, query);

    // Cache result
    await redis.set(cacheKey, result, config.cache.metricsTTL);

    return result;
  }

  private async executeMetricQuery(metricKey: string, query: MetricQuery): Promise<MetricResult> {
    const handler = this.metricHandlers[metricKey];
    
    if (!handler) {
      throw new AppError(`Unknown metric: ${metricKey}`, 400);
    }

    const data = await handler(query);
    const metadata = this.getMetricMetadata(metricKey);

    return {
      metric_key: metricKey,
      data,
      metadata,
    };
  }

  private metricHandlers: Record<string, (query: MetricQuery) => Promise<any[]>> = {
    total_revenue: async (query) => {
      const sql = `
        SELECT 
          ${this.getDateTrunc(query.granularity)} as date,
          sum(order_value) as value
        FROM orders
        WHERE timestamp >= {start_date:DateTime}
          AND timestamp < {end_date:DateTime}
          ${this.buildFilterClause(query.filters)}
        GROUP BY date
        ORDER BY date
      `;

      return await clickhouse.query(sql, {
        start_date: query.start_date.toISOString(),
        end_date: query.end_date.toISOString(),
      });
    },

    total_orders: async (query) => {
      const sql = `
        SELECT 
          ${this.getDateTrunc(query.granularity)} as date,
          count(DISTINCT order_id) as value
        FROM orders
        WHERE timestamp >= {start_date:DateTime}
          AND timestamp < {end_date:DateTime}
          ${this.buildFilterClause(query.filters)}
        GROUP BY date
        ORDER BY date
      `;

      return await clickhouse.query(sql, {
        start_date: query.start_date.toISOString(),
        end_date: query.end_date.toISOString(),
      });
    },

    average_order_value: async (query) => {
      const sql = `
        SELECT 
          ${this.getDateTrunc(query.granularity)} as date,
          avg(order_value) as value
        FROM orders
        WHERE timestamp >= {start_date:DateTime}
          AND timestamp < {end_date:DateTime}
          ${this.buildFilterClause(query.filters)}
        GROUP BY date
        ORDER BY date
      `;

      return await clickhouse.query(sql, {
        start_date: query.start_date.toISOString(),
        end_date: query.end_date.toISOString(),
      });
    },

    active_customers: async (query) => {
      const sql = `
        SELECT 
          ${this.getDateTrunc(query.granularity)} as date,
          uniq(user_id) as value
        FROM orders
        WHERE timestamp >= {start_date:DateTime}
          AND timestamp < {end_date:DateTime}
          ${this.buildFilterClause(query.filters)}
        GROUP BY date
        ORDER BY date
      `;

      return await clickhouse.query(sql, {
        start_date: query.start_date.toISOString(),
        end_date: query.end_date.toISOString(),
      });
    },

    search_volume: async (query) => {
      const sql = `
        SELECT 
          ${this.getDateTrunc(query.granularity)} as date,
          count() as value
        FROM search_events
        WHERE timestamp >= {start_date:DateTime}
          AND timestamp < {end_date:DateTime}
          ${this.buildFilterClause(query.filters)}
        GROUP BY date
        ORDER BY date
      `;

      return await clickhouse.query(sql, {
        start_date: query.start_date.toISOString(),
        end_date: query.end_date.toISOString(),
      });
    },

    conversion_rate: async (query) => {
      const sql = `
        SELECT 
          ${this.getDateTrunc(query.granularity)} as date,
          countIf(event_type = 'order') * 100.0 / countIf(event_type = 'search') as value
        FROM events
        WHERE timestamp >= {start_date:DateTime}
          AND timestamp < {end_date:DateTime}
          ${this.buildFilterClause(query.filters)}
        GROUP BY date
        ORDER BY date
      `;

      return await clickhouse.query(sql, {
        start_date: query.start_date.toISOString(),
        end_date: query.end_date.toISOString(),
      });
    },
  };

  async getTrendingParts(
    limit: number = 10,
    timeframe: '24h' | '7d' | '30d' = '7d',
    metric: 'searches' | 'views' | 'orders' = 'searches'
  ): Promise<any[]> {
    const cacheKey = `${this.cacheKeyPrefix}trending:${timeframe}:${metric}:${limit}`;
    
    const cached = await redis.get<any[]>(cacheKey);
    if (cached) {
      return cached;
    }

    const hours = timeframe === '24h' ? 24 : timeframe === '7d' ? 168 : 720;
    
    const metricColumn = {
      searches: 'search_count',
      views: 'view_count',
      orders: 'order_count',
    }[metric];

    const sql = `
      SELECT 
        part_id,
        part_name,
        sum(${metricColumn}) as current_count,
        lag(sum(${metricColumn})) OVER (PARTITION BY part_id ORDER BY event_date) as previous_count,
        (current_count - previous_count) * 100.0 / previous_count as change_pct
      FROM trending_parts_mv
      WHERE event_date >= now() - INTERVAL ${hours} HOUR
      GROUP BY part_id, part_name, event_date
      ORDER BY change_pct DESC
      LIMIT ${limit}
    `;

    const result = await clickhouse.query(sql);
    
    await redis.set(cacheKey, result, 300); // 5 minute cache
    
    return result;
  }

  async getConversionFunnel(query: MetricQuery): Promise<any> {
    const cacheKey = this.buildCacheKey('conversion_funnel', query);
    
    const cached = await redis.get<any>(cacheKey);
    if (cached) {
      return cached;
    }

    const sql = `
      SELECT 
        funnel_step as step,
        count() as count,
        count() * 100.0 / (SELECT count() FROM funnel_events WHERE funnel_step = 'search' 
          AND timestamp >= {start_date:DateTime} AND timestamp < {end_date:DateTime}) as conversion_rate
      FROM funnel_events
      WHERE timestamp >= {start_date:DateTime}
        AND timestamp < {end_date:DateTime}
      GROUP BY funnel_step
      ORDER BY 
        CASE funnel_step
          WHEN 'search' THEN 1
          WHEN 'browse' THEN 2
          WHEN 'cart' THEN 3
          WHEN 'order' THEN 4
        END
    `;

    const steps = await clickhouse.query(sql, {
      start_date: query.start_date.toISOString(),
      end_date: query.end_date.toISOString(),
    });

    const result = {
      steps,
      total_conversion_rate: steps.length > 0 ? steps[steps.length - 1].conversion_rate : 0,
    };

    await redis.set(cacheKey, result, config.cache.metricsTTL);
    
    return result;
  }

  async getVendorPerformance(query: MetricQuery): Promise<any[]> {
    const cacheKey = this.buildCacheKey('vendor_performance', query);
    
    const cached = await redis.get<any[]>(cacheKey);
    if (cached) {
      return cached;
    }

    const sql = `
      SELECT 
        vendor_id,
        vendor_name,
        sum(total_revenue) as revenue,
        sum(order_count) as order_count,
        avg(avg_rating) as avg_rating,
        avg(avg_delivery_time) as lead_time_avg,
        avg(availability_rate) as availability_rate,
        sum(defect_count) * 100.0 / sum(order_count) as defect_rate,
        (avg_rating * 0.3 + (100 - avg_delivery_time / 24) * 0.3 + availability_rate * 0.4) as score
      FROM vendor_performance_mv
      WHERE event_date >= {start_date:Date}
        AND event_date < {end_date:Date}
      GROUP BY vendor_id, vendor_name
      ORDER BY score DESC
    `;

    const result = await clickhouse.query(sql, {
      start_date: query.start_date.toISOString().split('T')[0],
      end_date: query.end_date.toISOString().split('T')[0],
    });

    await redis.set(cacheKey, result, config.cache.metricsTTL);
    
    return result;
  }

  async getTopSearchQueries(
    limit: number = 20,
    timeframe: '24h' | '7d' | '30d' = '7d'
  ): Promise<any[]> {
    const cacheKey = `${this.cacheKeyPrefix}top_searches:${timeframe}:${limit}`;
    
    const cached = await redis.get<any[]>(cacheKey);
    if (cached) {
      return cached;
    }

    const days = timeframe === '24h' ? 1 : timeframe === '7d' ? 7 : 30;

    const sql = `
      SELECT 
        search_query,
        sum(search_count) as total_searches,
        sum(conversion_count) as conversions,
        conversions * 100.0 / total_searches as conversion_rate,
        sum(zero_result_count) as zero_results
      FROM search_trends_mv
      WHERE event_date >= today() - INTERVAL ${days} DAY
      GROUP BY search_query
      ORDER BY total_searches DESC
      LIMIT ${limit}
    `;

    const result = await clickhouse.query(sql);
    
    await redis.set(cacheKey, result, 600); // 10 minute cache
    
    return result;
  }

  private buildCacheKey(metricKey: string, query: MetricQuery): string {
    const filterHash = JSON.stringify(query.filters || {});
    return `${this.cacheKeyPrefix}${metricKey}:${query.start_date.toISOString()}:${query.end_date.toISOString()}:${query.granularity}:${filterHash}`;
  }

  private getDateTrunc(granularity: string): string {
    const truncMap: Record<string, string> = {
      hourly: 'toStartOfHour(timestamp)',
      daily: 'toDate(timestamp)',
      weekly: 'toMonday(timestamp)',
      monthly: 'toStartOfMonth(timestamp)',
    };
    return truncMap[granularity] || truncMap.daily;
  }

  private buildFilterClause(filters?: Record<string, any>): string {
    if (!filters || Object.keys(filters).length === 0) {
      return '';
    }

    const clauses: string[] = [];
    
    if (filters.category) {
      clauses.push(`AND category = '${filters.category}'`);
    }
    
    if (filters.vendor_id) {
      clauses.push(`AND vendor_id = '${filters.vendor_id}'`);
    }
    
    if (filters.part_id) {
      clauses.push(`AND part_id = '${filters.part_id}'`);
    }

    return clauses.join(' ');
  }

  private getMetricMetadata(metricKey: string): any {
    const metadata: Record<string, any> = {
      total_revenue: {
        unit: 'currency',
        format: 'USD',
        description: 'Total revenue from all orders',
      },
      total_orders: {
        unit: 'count',
        format: 'number',
        description: 'Total number of orders',
      },
      average_order_value: {
        unit: 'currency',
        format: 'USD',
        description: 'Average value per order',
      },
      active_customers: {
        unit: 'count',
        format: 'number',
        description: 'Number of active customers',
      },
      search_volume: {
        unit: 'count',
        format: 'number',
        description: 'Total number of searches',
      },
      conversion_rate: {
        unit: 'percentage',
        format: 'percent',
        description: 'Percentage of searches that lead to orders',
      },
    };

    return metadata[metricKey] || { unit: 'unknown', format: 'number', description: '' };
  }

  async invalidateCache(pattern?: string): Promise<number> {
    const searchPattern = pattern || `${this.cacheKeyPrefix}*`;
    return await redis.flushPattern(searchPattern);
  }
}

export const metricsService = new MetricsService();
