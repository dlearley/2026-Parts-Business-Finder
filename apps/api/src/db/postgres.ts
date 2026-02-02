import { Pool, PoolClient, QueryResult } from 'pg';
import { config } from '../config/config.js';
import { logger } from '../utils/logger.js';

class PostgresDatabase {
  private pool: Pool;

  constructor() {
    this.pool = new Pool(config.postgres);
    
    this.pool.on('error', (err) => {
      logger.error('Unexpected PostgreSQL pool error', { error: err });
    });

    this.pool.on('connect', () => {
      logger.debug('New PostgreSQL client connected');
    });
  }

  async query<T = any>(text: string, params?: any[]): Promise<QueryResult<T>> {
    const start = Date.now();
    try {
      const result = await this.pool.query<T>(text, params);
      const duration = Date.now() - start;
      logger.debug('Executed PostgreSQL query', { 
        text: text.substring(0, 100),
        duration,
        rows: result.rowCount 
      });
      return result;
    } catch (error) {
      logger.error('PostgreSQL query error', { 
        text: text.substring(0, 100),
        params,
        error 
      });
      throw error;
    }
  }

  async getClient(): Promise<PoolClient> {
    return await this.pool.connect();
  }

  async transaction<T>(callback: (client: PoolClient) => Promise<T>): Promise<T> {
    const client = await this.getClient();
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

  async healthCheck(): Promise<boolean> {
    try {
      await this.query('SELECT 1');
      return true;
    } catch (error) {
      logger.error('PostgreSQL health check failed', { error });
      return false;
    }
  }

  async close(): Promise<void> {
    await this.pool.end();
    logger.info('PostgreSQL pool closed');
  }
}

export const db = new PostgresDatabase();
