export interface LoadBalancerConfig {
  algorithms: {
    roundRobin: {
      enabled: boolean;
      healthCheckInterval: number;
      healthyThreshold: number;
      unhealthyThreshold: number;
    };
    leastConnections: {
      enabled: boolean;
      maxConnections: number;
    };
    weighted: {
      enabled: boolean;
      weights: Record<string, number>;
    };
    stickySessions: {
      enabled: boolean;
      duration: number;
    };
  };
}

export interface CircuitBreakerConfig {
  failureThreshold: {
    count: number;
    percentage: number;
    window: number;
  };
  resetTimeout: number;
  states: {
    CLOSED: string;
    OPEN: string;
    HALF_OPEN: string;
  };
  fallback: {
    enabled: boolean;
    strategy: 'cache' | 'default' | 'error';
  };
}

export interface RateLimiterConfig {
  capacity: number;
  refillRate: number;
  perUser: Record<string, number>;
  byTier: {
    free: number;
    pro: number;
    enterprise: number;
  };
}

export interface RedisClusterConfig {
  nodes: Array<{
    host: string;
    port: number;
  }>;
  options: {
    dnsLookup?: string;
    redisOptions: {
      password?: string;
      tls: boolean;
    };
    maxRedirections: number;
    retryDelayOnFailover: number;
    retryDelayOnClusterDown: number;
  };
}

export interface CacheOptimization {
  poolSize: number;
  pipelineSize: number;
  compression: {
    enabled: boolean;
    threshold: number;
  };
  distribution: string;
  replication: {
    factor: number;
    writeConcern: string;
  };
}

export interface QueueMetrics {
  totalJobs: number;
  waitingJobs: number;
  activeJobs: number;
  completedJobs: number;
  failedJobs: number;
  averageProcessTime: number;
  averageWaitTime: number;
  throughput: number;
}

export interface PerformanceMetrics {
  responseTime: {
    p50: number;
    p95: number;
    p99: number;
  };
  requestsPerSecond: number;
  errorRate: number;
  cpuUtilization: number;
  memoryUtilization: number;
  diskUtilization: number;
  queueDepth: number;
  workerUtilization: number;
  cacheHitRate: number;
  connectionPoolUtilization: number;
  slowQueryCount: number;
}

export enum CircuitState {
  CLOSED = 'CLOSED',
  OPEN = 'OPEN',
  HALF_OPEN = 'HALF_OPEN'
}

export enum Priority {
  CRITICAL = 1,
  HIGH = 2,
  NORMAL = 3,
  LOW = 4
}

export interface DatabaseConfig {
  primary: {
    host: string;
    port: number;
    database: string;
    user: string;
    password: string;
  };
  replicas: Array<{
    host: string;
    port: number;
    database: string;
    user: string;
    password: string;
  }>;
  pool: {
    min: number;
    max: number;
    idleTimeoutMillis: number;
    connectionTimeoutMillis: number;
  };
}
