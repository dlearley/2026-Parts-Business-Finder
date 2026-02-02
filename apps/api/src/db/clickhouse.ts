import { createClient, ClickHouseClient } from '@clickhouse/client';
import { config } from '../config/config.js';
import { logger } from '../utils/logger.js';

class ClickHouseDatabase {
  private client: ClickHouseClient;

  constructor() {
    this.client = createClient({
      host: config.clickhouse.host,
      username: config.clickhouse.username,
      password: config.clickhouse.password,
      database: config.clickhouse.database,
      request_timeout: config.clickhouse.request_timeout,
    });

    logger.info('ClickHouse client initialized');
  }

  async query<T = any>(query: string, params?: Record<string, any>): Promise<T[]> {
    const start = Date.now();
    try {
      const resultSet = await this.client.query({
        query,
        query_params: params,
        format: 'JSONEachRow',
      });

      const data = await resultSet.json<T>();
      const duration = Date.now() - start;
      
      logger.debug('Executed ClickHouse query', {
        query: query.substring(0, 100),
        duration,
        rows: Array.isArray(data) ? data.length : 0,
      });

      return Array.isArray(data) ? data : [data];
    } catch (error) {
      logger.error('ClickHouse query error', {
        query: query.substring(0, 100),
        params,
        error,
      });
      throw error;
    }
  }

  async insert(table: string, data: any[]): Promise<void> {
    try {
      await this.client.insert({
        table,
        values: data,
        format: 'JSONEachRow',
      });
      logger.debug('Inserted data into ClickHouse', { table, rows: data.length });
    } catch (error) {
      logger.error('ClickHouse insert error', { table, error });
      throw error;
    }
  }

  async healthCheck(): Promise<boolean> {
    try {
      await this.query('SELECT 1');
      return true;
    } catch (error) {
      logger.error('ClickHouse health check failed', { error });
      return false;
    }
  }

  async close(): Promise<void> {
    await this.client.close();
    logger.info('ClickHouse client closed');
  }

  // Helper method for executing queries with timeout
  async queryWithTimeout<T = any>(
    query: string, 
    params?: Record<string, any>,
    timeoutMs: number = config.query.timeout
  ): Promise<T[]> {
    return Promise.race([
      this.query<T>(query, params),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('Query timeout')), timeoutMs)
      ),
    ]);
  }
}

export const clickhouse = new ClickHouseDatabase();
