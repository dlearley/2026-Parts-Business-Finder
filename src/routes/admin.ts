import { Router } from 'express';
import { asyncHandler } from '@/middleware';
import { prometheusRegistry } from '@/observability/metrics/collector';
import { alertingManager, sloManager } from '@/observability/alerting/manager';
import { circuitBreakerRegistry } from '@/observability/error-handling/circuit-breaker';
import { logger } from '@/observability/logging/logger';

const router = Router();

// System status overview
router.get('/status', asyncHandler(async (req, res) => {
  const health = await import('@/observability/health/health-checker').then(m => 
    m.healthChecker.performHealthCheck(true)
  );

  const alertStats = alertingManager.getAlertingStats();
  const circuitBreakerStats = circuitBreakerRegistry.getAggregatedStats();

  res.json({
    status: health.status,
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    version: '1.0.0',
    environment: process.env.NODE_ENV || 'development',
    health,
    alerts: alertStats,
    circuitBreakers: circuitBreakerStats,
  });
}));

// Metrics summary
router.get('/metrics/summary', asyncHandler(async (req, res) => {
  const metrics = await prometheusRegistry.metrics();
  
  // Parse basic metrics information
  const metricsText = metrics.toString();
  const metricLines = metricsText.split('\n').filter(line => line && !line.startsWith('#'));
  
  const summary = {
    totalMetrics: metricLines.length,
    timestamp: new Date().toISOString(),
    sampleMetrics: metricLines.slice(0, 10), // First 10 metrics as samples
  };

  res.json(summary);
}));

// Per-service metrics
router.get('/metrics/services', asyncHandler(async (req, res) => {
  // This would typically query Prometheus for service-specific metrics
  // For now, return mock data
  const services = [
    {
      name: 'api-gateway',
      status: 'healthy',
      metrics: {
        requestRate: 150.5,
        errorRate: 0.02,
        latencyP95: 245,
        latencyP99: 890,
      },
    },
    {
      name: 'database',
      status: 'healthy',
      metrics: {
        connectionPool: 45,
        queryLatencyP95: 12,
        queryLatencyP99: 45,
        errorRate: 0.01,
      },
    },
    {
      name: 'cache',
      status: 'healthy',
      metrics: {
        hitRate: 0.92,
        missRate: 0.08,
        evictions: 123,
        memoryUsage: '1.2GB',
      },
    },
  ];

  res.json({
    services,
    timestamp: new Date().toISOString(),
  });
}));

// Service-specific metrics
router.get('/metrics/:serviceName', asyncHandler(async (req, res) => {
  const { serviceName } = req.params;
  
  // Mock service-specific metrics
  const serviceMetrics = {
    [serviceName]: {
      requests: {
        total: 125000,
        rate: 150.5,
        errorRate: 0.02,
        latency: {
          p50: 45,
          p95: 245,
          p99: 890,
        },
      },
      resources: {
        cpu: 45.2,
        memory: 68.5,
        disk: 23.1,
      },
      dependencies: {
        database: { status: 'healthy', latency: 12 },
        cache: { status: 'healthy', hitRate: 0.92 },
        external_apis: { status: 'healthy', errorRate: 0.01 },
      },
    },
  };

  res.json({
    service: serviceName,
    metrics: serviceMetrics[serviceName] || {},
    timestamp: new Date().toISOString(),
  });
}));

// SLO status
router.get('/slo', asyncHandler(async (req, res) => {
  const sloConfigs = sloManager.getAllSLOConfigs();
  const sloStatuses = sloConfigs.map(config => ({
    service: config.service,
    name: config.name,
    target: config.target,
    measurement: config.measurement,
    window: config.window,
    currentStatus: sloManager.getSLOStatus(config.service, config.name),
    errorBudget: sloManager.getErrorBudgetStatus(config.service, config.name),
  }));

  res.json({
    slos: sloStatuses,
    timestamp: new Date().toISOString(),
  });
}));

// Service SLO details
router.get('/slo/:serviceName', asyncHandler(async (req, res) => {
  const { serviceName } = req.params;
  const sloConfigs = sloManager.getAllSLOConfigs().filter(config => config.service === serviceName);
  
  const sloDetails = sloConfigs.map(config => ({
    ...config,
    currentStatus: sloManager.getSLOStatus(config.service, config.name),
    errorBudget: sloManager.getErrorBudgetStatus(config.service, config.name),
    burnRateAlerts: config.burnRateAlerts || [],
  }));

  res.json({
    service: serviceName,
    slos: sloDetails,
    timestamp: new Date().toISOString(),
  });
}));

// Active alerts
router.get('/alerts', asyncHandler(async (req, res) => {
  const activeAlerts = alertingManager.getActiveAlerts();
  
  res.json({
    alerts: activeAlerts,
    count: activeAlerts.length,
    timestamp: new Date().toISOString(),
  });
}));

// Alert history
router.get('/alerts/history', asyncHandler(async (req, res) => {
  const limit = parseInt(req.query.limit as string) || 100;
  const alertHistory = alertingManager.getAlertHistory(limit);
  
  res.json({
    alerts: alertHistory,
    count: alertHistory.length,
    timestamp: new Date().toISOString(),
  });
}));

// Acknowledge alert
router.post('/alerts/:alertId/acknowledge', asyncHandler(async (req, res) => {
  const { alertId } = req.params;
  const { acknowledgedBy } = req.body;
  
  const success = alertingManager.acknowledgeAlert(alertId, acknowledgedBy || 'system');
  
  if (success) {
    res.json({
      message: 'Alert acknowledged successfully',
      alertId,
      acknowledgedBy,
    });
  } else {
    res.status(404).json({
      error: 'Alert not found or already resolved',
      alertId,
    });
  }
}));

// Silence alert
router.post('/alerts/:alertId/silence', asyncHandler(async (req, res) => {
  const { alertId } = req.params;
  const { duration, reason } = req.body;
  
  if (!duration || !reason) {
    return res.status(400).json({
      error: 'Duration and reason are required',
    });
  }
  
  const success = alertingManager.silenceAlert(alertId, duration, reason);
  
  if (success) {
    res.json({
      message: 'Alert silenced successfully',
      alertId,
      duration,
      reason,
    });
  } else {
    res.status(404).json({
      error: 'Alert not found or already resolved',
      alertId,
    });
  }
}));

// Active incidents
router.get('/incidents', asyncHandler(async (req, res) => {
  // This would typically query the incidents table
  // For now, return mock data
  const incidents = [
    {
      id: 'INC-001',
      title: 'High API Error Rate',
      status: 'active',
      severity: 'critical',
      service: 'api-gateway',
      startedAt: new Date(Date.now() - 3600000).toISOString(),
      description: 'API error rate exceeded 5% threshold',
    },
  ];

  res.json({
    incidents,
    count: incidents.length,
    timestamp: new Date().toISOString(),
  });
}));

// Incident details
router.get('/incidents/:incidentId', asyncHandler(async (req, res) => {
  const { incidentId } = req.params;
  
  // Mock incident details
  const incident = {
    id: incidentId,
    title: 'High API Error Rate',
    status: 'active',
    severity: 'critical',
    service: 'api-gateway',
    startedAt: new Date(Date.now() - 3600000).toISOString(),
    description: 'API error rate exceeded 5% threshold',
    timeline: [
      {
        timestamp: new Date(Date.now() - 3600000).toISOString(),
        event: 'Alert triggered',
        description: 'High error rate detected',
      },
      {
        timestamp: new Date(Date.now() - 3500000).toISOString(),
        event: 'Investigation started',
        description: 'On-call engineer investigating',
      },
    ],
  };

  res.json({
    incident,
    timestamp: new Date().toISOString(),
  });
}));

// Performance endpoints
router.get('/performance/endpoints', asyncHandler(async (req, res) => {
  const endpoints = [
    {
      path: '/api/v1/leads',
      method: 'GET',
      avgLatency: 125,
      p95Latency: 245,
      p99Latency: 890,
      errorRate: 0.02,
      requestCount: 15420,
    },
    {
      path: '/api/v1/deals',
      method: 'POST',
      avgLatency: 345,
      p95Latency: 678,
      p99Latency: 1234,
      errorRate: 0.01,
      requestCount: 8920,
    },
    {
      path: '/api/v1/activities',
      method: 'GET',
      avgLatency: 89,
      p95Latency: 156,
      p99Latency: 234,
      errorRate: 0.01,
      requestCount: 23450,
    },
  ];

  res.json({
    endpoints,
    timestamp: new Date().toISOString(),
  });
}));

// Database performance
router.get('/performance/database', asyncHandler(async (req, res) => {
  const dbPerformance = {
    connections: {
      active: 45,
      idle: 12,
      total: 57,
      max: 100,
    },
    queries: {
      avgLatency: 15,
      p95Latency: 45,
      p99Latency: 123,
      slowQueries: 12,
      errorRate: 0.01,
    },
    tables: [
      {
        name: 'leads',
        rows: 125000,
        avgQueryTime: 8,
        lastVacuum: new Date(Date.now() - 86400000).toISOString(),
      },
      {
        name: 'deals',
        rows: 45000,
        avgQueryTime: 12,
        lastVacuum: new Date(Date.now() - 86400000).toISOString(),
      },
    ],
  };

  res.json({
    performance: dbPerformance,
    timestamp: new Date().toISOString(),
  });
}));

// External API performance
router.get('/performance/external-apis', asyncHandler(async (req, res) => {
  const apis = [
    {
      name: 'auth-service',
      endpoint: '/auth/verify',
      status: 'healthy',
      avgLatency: 25,
      p95Latency: 45,
      p99Latency: 123,
      errorRate: 0.001,
      requestCount: 125000,
      availability: 99.99,
    },
    {
      name: 'email-service',
      endpoint: '/email/send',
      status: 'healthy',
      avgLatency: 156,
      p95Latency: 234,
      p99Latency: 567,
      errorRate: 0.01,
      requestCount: 12450,
      availability: 99.95,
    },
  ];

  res.json({
    apis,
    timestamp: new Date().toISOString(),
  });
}));

// Trace details
router.get('/performance/traces/:traceId', asyncHandler(async (req, res) => {
  const { traceId } = req.params;
  
  // Mock trace data
  const trace = {
    traceId,
    spans: [
      {
        spanId: 'span1',
        operationName: 'POST /api/v1/leads',
        startTime: new Date(Date.now() - 1000).toISOString(),
        endTime: new Date(Date.now() - 500).toISOString(),
        duration: 500,
        tags: {
          'http.method': 'POST',
          'http.url': '/api/v1/leads',
          'http.status_code': '200',
        },
      },
      {
        spanId: 'span2',
        operationName: 'database.query',
        startTime: new Date(Date.now() - 800).toISOString(),
        endTime: new Date(Date.now() - 600).toISOString(),
        duration: 200,
        tags: {
          'db.type': 'postgresql',
          'db.statement': 'INSERT INTO leads...',
        },
      },
    ],
  };

  res.json({
    trace,
    timestamp: new Date().toISOString(),
  });
}));

// Error logs (would typically integrate with ELK stack)
router.get('/logs/errors', asyncHandler(async (req, res) => {
  const timeRange = req.query.timeRange as string || '1h';
  const limit = parseInt(req.query.limit as string) || 100;
  
  // Mock error logs
  const errorLogs = [
    {
      timestamp: new Date(Date.now() - 300000).toISOString(),
      level: 'ERROR',
      service: 'api-gateway',
      message: 'Database connection timeout',
      error: 'ConnectionError: connect ETIMEDOUT',
      stack: 'Error: connect ETIMEDOUT\n    at ...',
      requestId: 'req_123456789',
      userId: 'user_123',
    },
    {
      timestamp: new Date(Date.now() - 600000).toISOString(),
      level: 'ERROR',
      service: 'auth-service',
      message: 'JWT token validation failed',
      error: 'JsonWebTokenError: invalid signature',
      stack: 'JsonWebTokenError: invalid signature\n    at ...',
      requestId: 'req_987654321',
      userId: 'user_456',
    },
  ];

  res.json({
    logs: errorLogs.slice(0, limit),
    count: errorLogs.length,
    timeRange,
    timestamp: new Date().toISOString(),
  });
}));

// Audit logs
router.get('/logs/audit', asyncHandler(async (req, res) => {
  const timeRange = req.query.timeRange as string || '1h';
  const limit = parseInt(req.query.limit as string) || 100;
  
  // Mock audit logs
  const auditLogs = [
    {
      timestamp: new Date(Date.now() - 300000).toISOString(),
      action: 'CREATE',
      entity: 'lead',
      entityId: 'lead_123',
      userId: 'user_123',
      organizationId: 'org_456',
      ip: '192.168.1.100',
      userAgent: 'Mozilla/5.0...',
    },
    {
      timestamp: new Date(Date.now() - 600000).toISOString(),
      action: 'UPDATE',
      entity: 'deal',
      entityId: 'deal_789',
      userId: 'user_456',
      organizationId: 'org_456',
      ip: '192.168.1.101',
      userAgent: 'Mozilla/5.0...',
    },
  ];

  res.json({
    logs: auditLogs.slice(0, limit),
    count: auditLogs.length,
    timeRange,
    timestamp: new Date().toISOString(),
  });
}));

// Circuit breaker status
router.get('/circuit-breakers', asyncHandler(async (req, res) => {
  const allStats = circuitBreakerRegistry.getAllStats();
  
  res.json({
    circuitBreakers: allStats,
    summary: circuitBreakerRegistry.getAggregatedStats(),
    timestamp: new Date().toISOString(),
  });
}));

// Reset circuit breaker
router.post('/circuit-breakers/:serviceName/:operation/reset', asyncHandler(async (req, res) => {
  const { serviceName, operation } = req.params;
  
  const success = circuitBreakerRegistry.removeBreaker(serviceName, operation);
  
  if (success) {
    logger.info('Circuit breaker manually reset', { serviceName, operation });
    
    res.json({
      message: 'Circuit breaker reset successfully',
      service: serviceName,
      operation,
    });
  } else {
    res.status(404).json({
      error: 'Circuit breaker not found',
      service: serviceName,
      operation,
    });
  }
}));

export default router;