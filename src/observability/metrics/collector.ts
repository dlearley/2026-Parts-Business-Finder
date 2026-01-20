import client from 'prom-client';
import { Request, Response, NextFunction } from 'express';
import { logger } from './logger';

// Create a Registry to register metrics
const register = new client.Registry();

// Add default metrics
client.collectDefaultMetrics({ register });

// Custom metrics configuration
const httpRequestDuration = new client.Histogram({
  name: 'http_request_duration_seconds',
  help: 'Duration of HTTP requests in seconds',
  labelNames: ['method', 'route', 'status_code'] as const,
  buckets: [0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10], // Buckets in seconds
});

const httpRequestsTotal = new client.Counter({
  name: 'http_requests_total',
  help: 'Total number of HTTP requests',
  labelNames: ['method', 'route', 'status_code'] as const,
});

const httpErrorsTotal = new client.Counter({
  name: 'http_errors_total',
  help: 'Total number of HTTP errors',
  labelNames: ['method', 'route', 'status_code', 'error_type'] as const,
});

const activeConnections = new client.Gauge({
  name: 'http_active_connections',
  help: 'Number of active HTTP connections',
});

const businessLeadsCreated = new client.Counter({
  name: 'business_leads_created_total',
  help: 'Total number of leads created',
  labelNames: ['organization_id', 'source'] as const,
});

const businessDealsCreated = new client.Counter({
  name: 'business_deals_created_total',
  help: 'Total number of deals created',
  labelNames: ['organization_id', 'stage'] as const,
});

const businessDealsClosed = new client.Counter({
  name: 'business_deals_closed_total',
  help: 'Total number of deals closed',
  labelNames: ['organization_id', 'result'] as const,
});

const businessRevenue = new client.Counter({
  name: 'business_revenue_total',
  help: 'Total revenue generated',
  labelNames: ['organization_id', 'currency'] as const,
});

const databaseConnectionPool = new client.Gauge({
  name: 'database_connections_active',
  help: 'Number of active database connections',
  labelNames: ['pool_name'] as const,
});

const databaseQueryDuration = new client.Histogram({
  name: 'database_query_duration_seconds',
  help: 'Duration of database queries in seconds',
  labelNames: ['operation', 'table'] as const,
  buckets: [0.001, 0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5],
});

const databaseErrors = new client.Counter({
  name: 'database_errors_total',
  help: 'Total number of database errors',
  labelNames: ['operation', 'table', 'error_type'] as const,
});

const cacheHits = new client.Counter({
  name: 'cache_hits_total',
  help: 'Total number of cache hits',
  labelNames: ['cache_type'] as const,
});

const cacheMisses = new client.Counter({
  name: 'cache_misses_total',
  help: 'Total number of cache misses',
  labelNames: ['cache_type'] as const,
});

const cacheEvictions = new client.Counter({
  name: 'cache_evictions_total',
  help: 'Total number of cache evictions',
  labelNames: ['cache_type'] as const,
});

const externalApiDuration = new client.Histogram({
  name: 'external_api_duration_seconds',
  help: 'Duration of external API calls in seconds',
  labelNames: ['service', 'endpoint', 'status'] as const,
  buckets: [0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10, 30],
});

const externalApiErrors = new client.Counter({
  name: 'external_api_errors_total',
  help: 'Total number of external API errors',
  labelNames: ['service', 'endpoint', 'status_code', 'error_type'] as const,
});

const messageQueueDepth = new client.Gauge({
  name: 'message_queue_depth',
  help: 'Current depth of message queues',
  labelNames: ['queue_name'] as const,
});

const messageQueueProcessingTime = new client.Histogram({
  name: 'message_queue_processing_time_seconds',
  help: 'Time spent processing messages',
  labelNames: ['queue_name', 'message_type'] as const,
  buckets: [0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10, 30],
});

const alertTriggers = new client.Counter({
  name: 'alerts_triggered_total',
  help: 'Total number of alerts triggered',
  labelNames: ['alert_name', 'severity', 'service'] as const,
});

const alertResolutions = new client.Counter({
  name: 'alerts_resolved_total',
  help: 'Total number of alerts resolved',
  labelNames: ['alert_name', 'severity', 'service'] as const,
});

const circuitBreakerState = new client.Gauge({
  name: 'circuit_breaker_state',
  help: 'Circuit breaker state (0=closed, 1=open, 2=half-open)',
  labelNames: ['service'] as const,
});

const retryAttempts = new client.Counter({
  name: 'retry_attempts_total',
  help: 'Total number of retry attempts',
  labelNames: ['service', 'operation'] as const,
});

const retrySuccesses = new client.Counter({
  name: 'retry_successes_total',
  help: 'Total number of successful retries',
  labelNames: ['service', 'operation'] as const,
});

const retryFailures = new client.Counter({
  name: 'retry_failures_total',
  help: 'Total number of failed retries',
  labelNames: ['service', 'operation', 'error_type'] as const,
});

// Resource utilization metrics
const cpuUsage = new client.Gauge({
  name: 'system_cpu_usage_percent',
  help: 'CPU usage percentage',
});

const memoryUsage = new client.Gauge({
  name: 'system_memory_usage_bytes',
  help: 'Memory usage in bytes',
});

const memoryUsagePercent = new client.Gauge({
  name: 'system_memory_usage_percent',
  help: 'Memory usage percentage',
});

const diskUsage = new client.Gauge({
  name: 'system_disk_usage_percent',
  help: 'Disk usage percentage',
});

// Process metrics
const processStartTime = new client.Gauge({
  name: 'process_start_time_seconds',
  help: 'Start time of the process since unix epoch in seconds',
});

const processUptime = new client.Gauge({
  name: 'process_uptime_seconds',
  help: 'Time the process has been running in seconds',
});

// Business SLI metrics
const sliAvailability = new client.Gauge({
  name: 'sli_availability_percent',
  help: 'Service Level Indicator for availability',
  labelNames: ['service'] as const,
});

const sliLatencyP95 = new client.Gauge({
  name: 'sli_latency_p95_seconds',
  help: 'Service Level Indicator for P95 latency',
  labelNames: ['service'] as const,
});

const sliLatencyP99 = new client.Gauge({
  name: 'sli_latency_p99_seconds',
  help: 'Service Level Indicator for P99 latency',
  labelNames: ['service'] as const,
});

const sliErrorRate = new client.Gauge({
  name: 'sli_error_rate_percent',
  help: 'Service Level Indicator for error rate',
  labelNames: ['service'] as const,
});

const errorBudgetConsumed = new client.Gauge({
  name: 'error_budget_consumed_percent',
  help: 'Percentage of error budget consumed',
  labelNames: ['service', 'slo_type'] as const,
});

// Error budget tracking
const errorBudgets = new Map<string, { consumed: number; total: number }>();

// Register all metrics
register.registerMetric(httpRequestDuration);
register.registerMetric(httpRequestsTotal);
register.registerMetric(httpErrorsTotal);
register.registerMetric(activeConnections);
register.registerMetric(businessLeadsCreated);
register.registerMetric(businessDealsCreated);
register.registerMetric(businessDealsClosed);
register.registerMetric(businessRevenue);
register.registerMetric(databaseConnectionPool);
register.registerMetric(databaseQueryDuration);
register.registerMetric(databaseErrors);
register.registerMetric(cacheHits);
register.registerMetric(cacheMisses);
register.registerMetric(cacheEvictions);
register.registerMetric(externalApiDuration);
register.registerMetric(externalApiErrors);
register.registerMetric(messageQueueDepth);
register.registerMetric(messageQueueProcessingTime);
register.registerMetric(alertTriggers);
register.registerMetric(alertResolutions);
register.registerMetric(circuitBreakerState);
register.registerMetric(retryAttempts);
register.registerMetric(retrySuccesses);
register.registerMetric(retryFailures);
register.registerMetric(cpuUsage);
register.registerMetric(memoryUsage);
register.registerMetric(memoryUsagePercent);
register.registerMetric(diskUsage);
register.registerMetric(processStartTime);
register.registerMetric(processUptime);
register.registerMetric(sliAvailability);
register.registerMetric(sliLatencyP95);
register.registerMetric(sliLatencyP99);
register.registerMetric(sliErrorRate);
register.registerMetric(errorBudgetConsumed);

// Metrics middleware
export function metricsMiddleware() {
  return (req: Request, res: Response, next: NextFunction) => {
    const startTime = Date.now();
    
    // Increment active connections
    activeConnections.inc();

    // Override res.end to record metrics
    const originalEnd = res.end;
    res.end = (chunk?: any, encoding?: any) => {
      const duration = (Date.now() - startTime) / 1000; // Convert to seconds
      const route = req.route?.path || req.path;
      const statusCode = res.statusCode.toString();

      // Record request duration
      httpRequestDuration
        .labels(req.method, route, statusCode)
        .observe(duration);

      // Record request totals
      httpRequestsTotal
        .labels(req.method, route, statusCode)
        .inc();

      // Record errors
      if (res.statusCode >= 400) {
        const errorType = res.statusCode >= 500 ? 'server_error' : 'client_error';
        httpErrorsTotal
          .labels(req.method, route, statusCode, errorType)
          .inc();
      }

      // Decrement active connections
      activeConnections.dec();

      // Call original end method
      originalEnd.call(res, chunk, encoding);
    };

    next();
  };
}

// Business metrics functions
export function recordLeadCreated(organizationId: string, source: string = 'api'): void {
  businessLeadsCreated.labels(organizationId, source).inc();
  logger.debug('Lead created metric recorded', { organizationId, source });
}

export function recordDealCreated(organizationId: string, stage: string): void {
  businessDealsCreated.labels(organizationId, stage).inc();
  logger.debug('Deal created metric recorded', { organizationId, stage });
}

export function recordDealClosed(organizationId: string, result: 'won' | 'lost'): void {
  businessDealsClosed.labels(organizationId, result).inc();
  logger.debug('Deal closed metric recorded', { organizationId, result });
}

export function recordRevenue(organizationId: string, amount: number, currency: string = 'USD'): void {
  businessRevenue.labels(organizationId, currency).inc(amount);
  logger.debug('Revenue metric recorded', { organizationId, amount, currency });
}

// Database metrics functions
export function recordDatabaseConnection(activeConnections: number, poolName: string = 'default'): void {
  databaseConnectionPool.labels(poolName).set(activeConnections);
}

export function recordDatabaseQuery(operation: string, table: string, duration: number): void {
  databaseQueryDuration.labels(operation, table).observe(duration);
  logger.debug('Database query metric recorded', { operation, table, duration });
}

export function recordDatabaseError(operation: string, table: string, errorType: string): void {
  databaseErrors.labels(operation, table, errorType).inc();
  logger.debug('Database error metric recorded', { operation, table, errorType });
}

// Cache metrics functions
export function recordCacheHit(cacheType: string = 'redis'): void {
  cacheHits.labels(cacheType).inc();
}

export function recordCacheMiss(cacheType: string = 'redis'): void {
  cacheMisses.labels(cacheType).inc();
}

export function recordCacheEviction(cacheType: string = 'redis'): void {
  cacheEvictions.labels(cacheType).inc();
}

// External API metrics functions
export function recordExternalApiCall(service: string, endpoint: string, duration: number, status: string): void {
  externalApiDuration.labels(service, endpoint, status).observe(duration);
  
  if (status.startsWith('4') || status.startsWith('5')) {
    const errorType = status.startsWith('5') ? 'server_error' : 'client_error';
    externalApiErrors.labels(service, endpoint, status, errorType).inc();
  }
}

// Message queue metrics functions
export function recordQueueDepth(queueName: string, depth: number): void {
  messageQueueDepth.labels(queueName).set(depth);
}

export function recordQueueProcessingTime(queueName: string, messageType: string, duration: number): void {
  messageQueueProcessingTime.labels(queueName, messageType).observe(duration);
}

// Alert metrics functions
export function recordAlertTriggered(alertName: string, severity: 'critical' | 'high' | 'medium' | 'low', service: string): void {
  alertTriggers.labels(alertName, severity, service).inc();
  logger.warn('Alert triggered', { alertName, severity, service });
}

export function recordAlertResolved(alertName: string, severity: 'critical' | 'high' | 'medium' | 'low', service: string): void {
  alertResolutions.labels(alertName, severity, service).inc();
  logger.info('Alert resolved', { alertName, severity, service });
}

// Circuit breaker metrics functions
export function recordCircuitBreakerState(service: string, state: 'closed' | 'open' | 'half-open'): void {
  const stateValue = state === 'closed' ? 0 : state === 'open' ? 1 : 2;
  circuitBreakerState.labels(service).set(stateValue);
}

// Retry metrics functions
export function recordRetryAttempt(service: string, operation: string): void {
  retryAttempts.labels(service, operation).inc();
}

export function recordRetrySuccess(service: string, operation: string): void {
  retrySuccesses.labels(service, operation).inc();
}

export function recordRetryFailure(service: string, operation: string, errorType: string): void {
  retryFailures.labels(service, operation, errorType).inc();
}

// Resource metrics functions
export function updateCpuUsage(usage: number): void {
  cpuUsage.set(usage);
}

export function updateMemoryUsage(bytes: number, percent: number): void {
  memoryUsage.set(bytes);
  memoryUsagePercent.set(percent);
}

export function updateDiskUsage(usage: number): void {
  diskUsage.set(usage);
}

export function setProcessStartTime(): void {
  processStartTime.set(Date.now() / 1000);
}

export function updateProcessUptime(uptime: number): void {
  processUptime.set(uptime);
}

// SLO/SLI metrics functions
export function updateSLIAvailability(service: string, availability: number): void {
  sliAvailability.labels(service).set(availability);
}

export function updateSLILatencyP95(service: string, latency: number): void {
  sliLatencyP95.labels(service).set(latency);
}

export function updateSLILatencyP99(service: string, latency: number): void {
  sliLatencyP99.labels(service).set(latency);
}

export function updateSLIErrorRate(service: string, errorRate: number): void {
  sliErrorRate.labels(service).set(errorRate);
}

// Error budget tracking
export function updateErrorBudget(service: string, sloType: string, consumed: number, total: number): void {
  errorBudgets.set(`${service}_${sloType}`, { consumed, total });
  const percentage = total > 0 ? (consumed / total) * 100 : 0;
  errorBudgetConsumed.labels(service, sloType).set(percentage);
}

export function getErrorBudgetStatus(service: string, sloType: string): { consumed: number; total: number; percentage: number } {
  const budget = errorBudgets.get(`${service}_${sloType}`) || { consumed: 0, total: 0 };
  const percentage = budget.total > 0 ? (budget.consumed / budget.total) * 100 : 0;
  return { ...budget, percentage };
}

// Metrics collection functions
export async function collectSystemMetrics(): Promise<void> {
  try {
    // These would typically come from system monitoring tools
    // For now, we'll use placeholder values that could be enhanced with actual system monitoring
    
    // Update process metrics
    const uptime = Math.floor(process.uptime());
    updateProcessUptime(uptime);
    
    // In a real implementation, you would use libraries like:
    // - os-utils for CPU/memory
    // - diskusage for disk space
    // - node-os-utils for various system metrics
    
    logger.debug('System metrics collected', { uptime });
  } catch (error) {
    logger.error('Failed to collect system metrics', { error: error.message });
  }
}

// Start periodic metrics collection
export function startMetricsCollection(): void {
  // Set process start time
  setProcessStartTime();
  
  // Collect system metrics every 30 seconds
  setInterval(collectSystemMetrics, 30000);
  
  logger.info('Metrics collection started');
}

// Export registry for Prometheus
export { register as prometheusRegistry };

// Export metrics for direct access if needed
export {
  httpRequestDuration,
  httpRequestsTotal,
  httpErrorsTotal,
  businessLeadsCreated,
  businessDealsCreated,
  businessDealsClosed,
  businessRevenue,
  databaseConnectionPool,
  databaseQueryDuration,
  databaseErrors,
  cacheHits,
  cacheMisses,
  cacheEvictions,
  externalApiDuration,
  externalApiErrors,
  messageQueueDepth,
  messageQueueProcessingTime,
  alertTriggers,
  alertResolutions,
  circuitBreakerState,
  retryAttempts,
  retrySuccesses,
  retryFailures,
  cpuUsage,
  memoryUsage,
  memoryUsagePercent,
  diskUsage,
  processStartTime,
  processUptime,
  sliAvailability,
  sliLatencyP95,
  sliLatencyP99,
  sliErrorRate,
  errorBudgetConsumed
};