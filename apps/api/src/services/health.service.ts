import { logger } from './logger.service';

export interface ComponentHealth {
  status: 'up' | 'down';
  details?: any;
}

export interface HealthStatus {
  status: 'ok' | 'error';
  timestamp: string;
  version: string;
  components: {
    database: ComponentHealth;
    redis: ComponentHealth;
    [key: string]: ComponentHealth;
  };
}

export class HealthService {
  static async getHealth(): Promise<HealthStatus> {
    const dbHealth = await this.checkDatabase();
    const redisHealth = await this.checkRedis();

    const overallStatus = dbHealth.status === 'up' && redisHealth.status === 'up' ? 'ok' : 'error';

    return {
      status: overallStatus,
      timestamp: new Date().toISOString(),
      version: process.env.APP_VERSION || '1.0.0',
      components: {
        database: dbHealth,
        redis: redisHealth,
      },
    };
  }

  static async checkDatabase(): Promise<ComponentHealth> {
    // Implement actual DB check here
    try {
      // e.g., await prisma.$queryRaw`SELECT 1`
      return { status: 'up' };
    } catch (error) {
      logger.error('Database health check failed', { error });
      return { status: 'down', details: error };
    }
  }

  static async checkRedis(): Promise<ComponentHealth> {
    // Implement actual Redis check here
    try {
      // e.g., await redis.ping()
      return { status: 'up' };
    } catch (error) {
      logger.error('Redis health check failed', { error });
      return { status: 'down', details: error };
    }
  }
}
