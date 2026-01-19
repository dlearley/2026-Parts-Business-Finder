import { Request, Response } from 'express';
import { Pool } from 'pg';
import Redis from 'redis';
import axios from 'axios';
import { logger } from '../logging/logger';
import { recordHealthCheck } from '../metrics/collector';
import config from '@/config';

export interface HealthStatus {
  status: 'healthy' | 'degraded' | 'unhealthy';
  timestamp: string;
  version: string;
  uptime: number;
  dependencies: Record<string, HealthCheckResult>;
  metrics?: {
    cpu?: number;
    memory?: number;
    disk?: number;
    connections?: number;
  };
}

export interface HealthCheckResult {
  status: 'ok' | 'degraded' | 'error';
  latency?: number;
  message?: string;
  details?: Record<string, any>;
}

export interface DependencyCheck {
  name: string;
  check: () => Promise<HealthCheckResult>;
  timeout: number;
  critical: boolean;
}

// Health check implementations
class HealthChecker {
  private dbPool?: Pool;
  private redisClient?: Redis.RedisClient;
  private startTime: number;

  constructor() {
    this.startTime = Date.now();
    this.initializeConnections();
  }

  private async initializeConnections(): Promise<void> {
    try {
      // Initialize database connection pool
      this.dbPool = new Pool({
        connectionString: config.DATABASE_URL,
        min: config.DB_POOL_MIN,
        max: config.DB_POOL_MAX,
        idleTimeoutMillis: config.DB_TIMEOUT,
      });

      // Initialize Redis client
      this.redisClient = Redis.createClient({
        url: config.REDIS_URL,
        password: config.REDIS_PASSWORD,
      });

      await this.redisClient.connect();
    } catch (error) {
      logger.error('Failed to initialize health check connections', { error: error.message });
    }
  }

  // Database health check
  async checkDatabase(): Promise<HealthCheckResult> {
    const startTime = Date.now();
    try {
      if (!this.dbPool) {
        throw new Error('Database pool not initialized');
      }

      const client = await this.dbPool.connect();
      try {
        const result = await client.query('SELECT NOW() as current_time, version() as db_version');
        const latency = Date.now() - startTime;

        // Get connection pool stats
        const poolStats = {
          totalCount: this.dbPool.totalCount,
          idleCount: this.dbPool.idleCount,
          waitingCount: this.dbPool.waitingCount,
        };

        return {
          status: 'ok',
          latency,
          message: 'Database connection successful',
          details: {
            version: result.rows[0].db_version,
            currentTime: result.rows[0].current_time,
            connections: poolStats,
          },
        };
      } finally {
        client.release();
      }
    } catch (error) {
      const latency = Date.now() - startTime;
      logger.error('Database health check failed', { error: error.message });
      return {
        status: 'error',
        latency,
        message: `Database health check failed: ${error.message}`,
      };
    }
  }

  // Redis/Cache health check
  async checkCache(): Promise<HealthCheckResult> {
    const startTime = Date.now();
    try {
      if (!this.redisClient) {
        throw new Error('Redis client not initialized');
      }

      const start = Date.now();
      const pingResult = await this.redisClient.ping();
      const latency = Date.now() - start;

      // Get Redis info
      const info = await this.redisClient.info('server');
      const usedMemory = info.match(/used_memory:(\d+)/);
      const maxMemory = info.match(/maxmemory:(\d+)/);

      return {
        status: 'ok',
        latency,
        message: 'Cache connection successful',
        details: {
          ping: pingResult,
          usedMemory: usedMemory ? parseInt(usedMemory[1], 10) : 0,
          maxMemory: maxMemory ? parseInt(maxMemory[1], 10) : 0,
        },
      };
    } catch (error) {
      const latency = Date.now() - startTime;
      logger.error('Cache health check failed', { error: error.message });
      return {
        status: 'error',
        latency,
        message: `Cache health check failed: ${error.message}`,
      };
    }
  }

  // External services health checks
  async checkAuthService(): Promise<HealthCheckResult> {
    const startTime = Date.now();
    try {
      const response = await axios.get(`${config.AUTH_SERVICE_URL}/health`, {
        timeout: 5000,
      });
      const latency = Date.now() - startTime;

      return {
        status: 'ok',
        latency,
        message: 'Auth service is healthy',
        details: response.data,
      };
    } catch (error) {
      const latency = Date.now() - startTime;
      logger.error('Auth service health check failed', { error: error.message });
      return {
        status: 'error',
        latency,
        message: `Auth service health check failed: ${error.message}`,
      };
    }
  }

  async checkSearchService(): Promise<HealthCheckResult> {
    const startTime = Date.now();
    try {
      const response = await axios.get(`${config.SEARCH_SERVICE_URL}/health`, {
        timeout: 5000,
      });
      const latency = Date.now() - startTime;

      return {
        status: 'ok',
        latency,
        message: 'Search service is healthy',
        details: response.data,
      };
    } catch (error) {
      const latency = Date.now() - startTime;
      logger.error('Search service health check failed', { error: error.message });
      return {
        status: 'error',
        latency,
        message: `Search service health check failed: ${error.message}`,
      };
    }
  }

  async checkEmailService(): Promise<HealthCheckResult> {
    const startTime = Date.now();
    try {
      const response = await axios.get(`${config.EMAIL_SERVICE_URL}/health`, {
        timeout: 5000,
      });
      const latency = Date.now() - startTime;

      return {
        status: 'ok',
        latency,
        message: 'Email service is healthy',
        details: response.data,
      };
    } catch (error) {
      const latency = Date.now() - startTime;
      logger.error('Email service health check failed', { error: error.message });
      return {
        status: 'error',
        latency,
        message: `Email service health check failed: ${error.message}`,
      };
    }
  }

  // System resources health check
  async checkSystemResources(): Promise<HealthCheckResult> {
    try {
      // In a real implementation, you would use libraries like:
      // - os-utils for CPU usage
      // - process.memoryUsage() for memory
      // - diskusage for disk space

      const memUsage = process.memoryUsage();
      const uptime = process.uptime();

      // Calculate memory percentage (simplified)
      const totalMem = memUsage.heapTotal;
      const usedMem = memUsage.heapUsed;
      const memPercent = (usedMem / totalMem) * 100;

      // These would be actual system metrics in a real implementation
      const cpuUsage = 0; // Placeholder
      const diskUsage = 0; // Placeholder

      const metrics = {
        cpu: cpuUsage,
        memory: memPercent,
        disk: diskUsage,
      };

      let status: 'ok' | 'degraded' | 'error' = 'ok';
      const issues: string[] = [];

      // Check thresholds
      if (memPercent > config.MEMORY_THRESHOLD) {
        status = 'error';
        issues.push(`Memory usage ${memPercent.toFixed(1)}% exceeds threshold ${config.MEMORY_THRESHOLD}%`);
      } else if (memPercent > config.MEMORY_THRESHOLD * 0.8) {
        status = status === 'error' ? 'error' : 'degraded';
        issues.push(`Memory usage ${memPercent.toFixed(1)}% approaching threshold`);
      }

      if (cpuUsage > config.CPU_THRESHOLD) {
        status = 'error';
        issues.push(`CPU usage ${cpuUsage.toFixed(1)}% exceeds threshold ${config.CPU_THRESHOLD}%`);
      } else if (cpuUsage > config.CPU_THRESHOLD * 0.8) {
        status = status === 'error' ? 'error' : 'degraded';
        issues.push(`CPU usage ${cpuUsage.toFixed(1)}% approaching threshold`);
      }

      return {
        status,
        message: issues.length > 0 ? issues.join('; ') : 'System resources healthy',
        details: {
          uptime,
          memory: {
            used: usedMem,
            total: totalMem,
            percent: memPercent,
          },
          cpu: cpuUsage,
          disk: diskUsage,
        },
      };
    } catch (error) {
      logger.error('System resources health check failed', { error: error.message });
      return {
        status: 'error',
        message: `System resources health check failed: ${error.message}`,
      };
    }
  }

  // Message queue health check
  async checkMessageQueue(): Promise<HealthCheckResult> {
    const startTime = Date.now();
    try {
      // This would implement actual message queue health check
      // For now, return a placeholder result
      
      return {
        status: 'ok',
        latency: Date.now() - startTime,
        message: 'Message queue is healthy',
        details: {
          queue: config.RABBITMQ_QUEUE,
          depth: 0, // Placeholder
        },
      };
    } catch (error) {
      const latency = Date.now() - startTime;
      logger.error('Message queue health check failed', { error: error.message });
      return {
        status: 'error',
        latency,
        message: `Message queue health check failed: ${error.message}`,
      };
    }
  }

  // Overall health check orchestrator
  async performHealthCheck(detailed: boolean = false): Promise<HealthStatus> {
    const startTime = Date.now();
    const dependencies: Record<string, HealthCheckResult> = {};

    // Define all dependency checks
    const checks: DependencyCheck[] = [
      { name: 'database', check: () => this.checkDatabase(), timeout: 5000, critical: true },
      { name: 'cache', check: () => this.checkCache(), timeout: 3000, critical: true },
      { name: 'auth_service', check: () => this.checkAuthService(), timeout: 5000, critical: true },
      { name: 'search_service', check: () => this.checkSearchService(), timeout: 5000, critical: false },
      { name: 'email_service', check: () => this.checkEmailService(), timeout: 5000, critical: false },
      { name: 'message_queue', check: () => this.checkMessageQueue(), timeout: 3000, critical: false },
    ];

    if (detailed) {
      checks.push({
        name: 'system_resources',
        check: () => this.checkSystemResources(),
        timeout: 2000,
        critical: true,
      });
    }

    // Execute all checks with timeout
    const results = await Promise.allSettled(
      checks.map(async (check) => {
        const timeoutPromise = new Promise<HealthCheckResult>((_, reject) => {
          setTimeout(() => reject(new Error(`Health check timeout after ${check.timeout}ms`)), check.timeout);
        });

        const result = await Promise.race([check.check(), timeoutPromise]);
        return { name: check.name, result, critical: check.critical };
      })
    );

    // Process results
    for (const result of results) {
      if (result.status === 'fulfilled') {
        dependencies[result.value.name] = result.value.result;
      } else {
        dependencies[result.reason.name] = {
          status: 'error',
          message: result.reason.message || 'Health check failed',
        };
      }
    }

    // Determine overall status
    let overallStatus: 'healthy' | 'degraded' | 'unhealthy' = 'healthy';
    let criticalErrors = 0;
    let totalErrors = 0;

    for (const [name, check] of Object.entries(dependencies)) {
      if (check.status === 'error') {
        totalErrors++;
        const isCritical = checks.find(c => c.name === name)?.critical;
        if (isCritical) {
          criticalErrors++;
        }
      } else if (check.status === 'degraded') {
        if (overallStatus === 'healthy') {
          overallStatus = 'degraded';
        }
      }
    }

    if (criticalErrors > 0) {
      overallStatus = 'unhealthy';
    } else if (totalErrors > 0) {
      overallStatus = 'degraded';
    }

    const healthStatus: HealthStatus = {
      status: overallStatus,
      timestamp: new Date().toISOString(),
      version: '1.0.0', // This would come from package.json
      uptime: Date.now() - this.startTime,
      dependencies,
    };

    // Add metrics if detailed
    if (detailed) {
      const memUsage = process.memoryUsage();
      healthStatus.metrics = {
        memory: (memUsage.heapUsed / memUsage.heapTotal) * 100,
        connections: this.dbPool?.totalCount || 0,
      };
    }

    // Record health check metrics
    recordHealthCheck(overallStatus, Object.keys(dependencies).length, totalErrors);

    logger.info('Health check completed', {
      status: overallStatus,
      duration: Date.now() - startTime,
      dependencies: Object.keys(dependencies).length,
      errors: totalErrors,
    });

    return healthStatus;
  }

  // Liveness check (simple process check)
  async performLivenessCheck(): Promise<{ status: string; timestamp: string }> {
    return {
      status: 'alive',
      timestamp: new Date().toISOString(),
    };
  }

  // Readiness check (dependencies availability)
  async performReadinessCheck(): Promise<{ status: string; dependencies: string[] }> {
    const criticalDependencies = ['database', 'cache'];
    const availableDependencies: string[] = [];
    const unavailableDependencies: string[] = [];

    // Check critical dependencies
    for (const dep of criticalDependencies) {
      try {
        const check = this.getDependencyCheck(dep);
        if (check) {
          const result = await check();
          if (result.status === 'ok') {
            availableDependencies.push(dep);
          } else {
            unavailableDependencies.push(dep);
          }
        }
      } catch (error) {
        unavailableDependencies.push(dep);
      }
    }

    const ready = unavailableDependencies.length === 0;

    return {
      status: ready ? 'ready' : 'not_ready',
      dependencies: availableDependencies,
    };
  }

  private getDependencyCheck(name: string): (() => Promise<HealthCheckResult>) | null {
    switch (name) {
      case 'database':
        return () => this.checkDatabase();
      case 'cache':
        return () => this.checkCache();
      case 'auth_service':
        return () => this.checkAuthService();
      case 'search_service':
        return () => this.checkSearchService();
      case 'email_service':
        return () => this.checkEmailService();
      case 'message_queue':
        return () => this.checkMessageQueue();
      default:
        return null;
    }
  }
}

// Export singleton instance
export const healthChecker = new HealthChecker();

// Health check controller functions
export async function getLiveness(req: Request, res: Response): Promise<void> {
  try {
    const liveness = await healthChecker.performLivenessCheck();
    res.status(200).json(liveness);
  } catch (error) {
    logger.error('Liveness check failed', { error: error.message });
    res.status(503).json({
      status: 'error',
      message: 'Liveness check failed',
      timestamp: new Date().toISOString(),
    });
  }
}

export async function getReadiness(req: Request, res: Response): Promise<void> {
  try {
    const readiness = await healthChecker.performReadinessCheck();
    const statusCode = readiness.status === 'ready' ? 200 : 503;
    res.status(statusCode).json(readiness);
  } catch (error) {
    logger.error('Readiness check failed', { error: error.message });
    res.status(503).json({
      status: 'error',
      message: 'Readiness check failed',
      timestamp: new Date().toISOString(),
    });
  }
}

export async function getDetailedHealth(req: Request, res: Response): Promise<void> {
  try {
    const health = await healthChecker.performHealthCheck(true);
    const statusCode = health.status === 'healthy' ? 200 : health.status === 'degraded' ? 200 : 503;
    res.status(statusCode).json(health);
  } catch (error) {
    logger.error('Detailed health check failed', { error: error.message });
    res.status(503).json({
      status: 'error',
      message: 'Detailed health check failed',
      timestamp: new Date().toISOString(),
    });
  }
}

// Health check scheduler for continuous monitoring
export function startHealthCheckScheduler(): void {
  const interval = config.HEALTH_CHECK_INTERVAL;

  setInterval(async () => {
    try {
      await healthChecker.performHealthCheck(false);
    } catch (error) {
      logger.error('Scheduled health check failed', { error: error.message });
    }
  }, interval);

  logger.info(`Health check scheduler started with interval: ${interval}ms`);
}