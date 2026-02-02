import { Pool, PoolClient } from 'pg';
import { createClient } from '@clickhouse/client';
import { createClient as createRedisClient, RedisClientType } from 'redis';
import winston from 'winston';

export class DatabaseService {
  private static instance: DatabaseService;
  private pgPool: Pool;
  private clickhouseClient: any;
  private redisClient: RedisClientType;

  private constructor() {
    this.pgPool = new Pool({
      host: process.env.DB_HOST || 'localhost',
      port: parseInt(process.env.DB_PORT || '5432'),
      database: process.env.DB_NAME || 'vendor_intelligence',
      user: process.env.DB_USER || 'postgres',
      password: process.env.DB_PASSWORD || 'password',
      max: 20,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 2000,
    });

    // Initialize ClickHouse client for analytics queries
    this.clickhouseClient = createClient({
      host: process.env.CLICKHOUSE_HOST || 'localhost',
      port: parseInt(process.env.CLICKHOUSE_PORT || '9000'),
      database: process.env.CLICKHOUSE_DB || 'vendor_analytics',
      username: process.env.CLICKHOUSE_USER || 'default',
      password: process.env.CLICKHOUSE_PASSWORD || '',
    });

    // Initialize Redis for caching
    this.redisClient = createRedisClient({
      socket: {
        host: process.env.REDIS_HOST || 'localhost',
        port: parseInt(process.env.REDIS_PORT || '6379'),
      },
    });
  }

  public static getInstance(): DatabaseService {
    if (!DatabaseService.instance) {
      DatabaseService.instance = new DatabaseService();
    }
    return DatabaseService.instance;
  }

  public async connect(): Promise<void> {
    try {
      // Test PostgreSQL connection
      await this.pgPool.query('SELECT NOW()');
      console.log('✅ Connected to PostgreSQL');

      // Test ClickHouse connection
      await this.clickhouseClient.query({ query: 'SELECT 1' });
      console.log('✅ Connected to ClickHouse');

      // Test Redis connection
      await this.redisClient.connect();
      await this.redisClient.ping();
      console.log('✅ Connected to Redis');

    } catch (error) {
      console.error('❌ Database connection failed:', error);
      throw error;
    }
  }

  public async disconnect(): Promise<void> {
    try {
      await this.pgPool.end();
      await this.clickhouseClient.close();
      await this.redisClient.quit();
    } catch (error) {
      console.error('Error disconnecting from databases:', error);
    }
  }

  // PostgreSQL methods
  public getPgPool(): Pool {
    return this.pgPool;
  }

  public async query(text: string, params?: any[]): Promise<any> {
    const client = await this.pgPool.connect();
    try {
      const result = await client.query(text, params);
      return result;
    } finally {
      client.release();
    }
  }

  public async getClient(): Promise<PoolClient> {
    return await this.pgPool.connect();
  }

  public async transaction<T>(callback: (client: PoolClient) => Promise<T>): Promise<T> {
    const client = await this.pgPool.connect();
    try {
      await client.query('BEGIN');
      const result = await callback(client);
      await client.query('COMMIT');
      return result;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  // ClickHouse methods
  public getClickhouseClient(): any {
    return this.clickhouseClient;
  }

  public async clickhouseQuery(query: string, params?: any): Promise<any> {
    try {
      const result = await this.clickhouseClient.query({
        query,
        format: 'JSONEachRow',
        query_params: params,
      });
      return await result.json();
    } catch (error) {
      console.error('ClickHouse query error:', error);
      throw error;
    }
  }

  // Redis methods
  public getRedisClient(): RedisClientType {
    return this.redisClient;
  }

  public async cacheGet(key: string): Promise<string | null> {
    try {
      return await this.redisClient.get(key);
    } catch (error) {
      console.error('Redis GET error:', error);
      return null;
    }
  }

  public async cacheSet(key: string, value: string, ttlSeconds?: number): Promise<void> {
    try {
      if (ttlSeconds) {
        await this.redisClient.setEx(key, ttlSeconds, value);
      } else {
        await this.redisClient.set(key, value);
      }
    } catch (error) {
      console.error('Redis SET error:', error);
    }
  }

  public async cacheDel(key: string): Promise<void> {
    try {
      await this.redisClient.del(key);
    } catch (error) {
      console.error('Redis DEL error:', error);
    }
  }

  public async cacheExists(key: string): Promise<boolean> {
    try {
      const result = await this.redisClient.exists(key);
      return result === 1;
    } catch (error) {
      console.error('Redis EXISTS error:', error);
      return false;
    }
  }

  // Utility methods for complex queries
  public async getVendorWithLatestScorecard(vendorId: string): Promise<any> {
    const query = `
      SELECT 
        v.*,
        vs.overall_score,
        vs.quality_score,
        vs.reliability_score,
        vs.responsiveness_score,
        vs.price_score,
        vs.growth_score,
        vs.tier,
        vs.trend,
        vs.calculated_at as scorecard_calculated_at
      FROM vendors v
      LEFT JOIN vendor_scorecards vs ON v.vendor_id = vs.vendor_id
      WHERE v.vendor_id = $1
      ORDER BY vs.calculated_at DESC
      LIMIT 1
    `;
    const result = await this.query(query, [vendorId]);
    return result.rows[0];
  }

  public async getVendorPerformanceHistory(vendorId: string, days: number = 90): Promise<any[]> {
    const query = `
      SELECT 
        date,
        on_time_delivery_pct,
        average_lead_time_days,
        availability_pct,
        defect_rate_pct,
        return_rate_pct,
        response_time_hours,
        resolution_time_hours,
        revenue
      FROM vendor_performance_daily
      WHERE vendor_id = $1 
        AND date >= CURRENT_DATE - INTERVAL '${days} days'
      ORDER BY date ASC
    `;
    const result = await this.query(query, [vendorId]);
    return result.rows;
  }

  public async getVendorPricingHistory(vendorId: string, partId?: string): Promise<any[]> {
    let query = `
      SELECT 
        part_id,
        part_name,
        category,
        price,
        effective_date,
        expired_date,
        discount_pct,
        moq
      FROM vendor_pricing_history
      WHERE vendor_id = $1
    `;
    const params: any[] = [vendorId];

    if (partId) {
      query += ` AND part_id = $2`;
      params.push(partId);
    }

    query += ` ORDER BY part_id, effective_date DESC`;

    const result = await this.query(query, params);
    return result.rows;
  }

  public async getTopVendorsByScore(limit: number = 10): Promise<any[]> {
    const query = `
      SELECT 
        v.vendor_id,
        v.name,
        v.country,
        vs.overall_score,
        vs.tier,
        vs.trend,
        COALESCE(SUM(vpd.revenue), 0) as total_revenue
      FROM vendors v
      JOIN vendor_scorecards vs ON v.vendor_id = vs.vendor_id
      LEFT JOIN vendor_performance_daily vpd ON v.vendor_id = vpd.vendor_id
        AND vpd.date >= CURRENT_DATE - INTERVAL '30 days'
      WHERE v.status = 'active'
        AND vs.calculated_at = (
          SELECT MAX(calculated_at) 
          FROM vendor_scorecards vs2 
          WHERE vs2.vendor_id = v.vendor_id
        )
      GROUP BY v.vendor_id, v.name, v.country, vs.overall_score, vs.tier, vs.trend
      ORDER BY vs.overall_score DESC
      LIMIT $1
    `;
    const result = await this.query(query, [limit]);
    return result.rows;
  }

  public async getRiskAssessment(): Promise<any[]> {
    const query = `
      SELECT 
        v.vendor_id,
        v.name,
        vrs.overall_risk_score,
        vrs.concentration_risk,
        vrs.quality_risk,
        vrs.delivery_risk,
        vrs.financial_risk,
        vrs.geopolitical_risk,
        vrs.risk_factors,
        vrs.recommendations,
        vrs.assessed_at,
        CASE 
          WHEN vrs.overall_risk_score > 70 THEN 'high'
          WHEN vrs.overall_risk_score > 40 THEN 'medium'
          ELSE 'low'
        END as risk_level
      FROM vendors v
      JOIN vendor_risk_scores vrs ON v.vendor_id = vrs.vendor_id
      WHERE vrs.assessed_at = (
        SELECT MAX(assessed_at) 
        FROM vendor_risk_scores vrs2 
        WHERE vrs2.vendor_id = v.vendor_id
      )
      ORDER BY vrs.overall_risk_score DESC
    `;
    const result = await this.query(query);
    return result.rows;
  }
}