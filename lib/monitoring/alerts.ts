export type AlertSeverity = 'low' | 'medium' | 'high' | 'critical';

export type AlertRule = {
  id: string;
  name: string;
  severity: AlertSeverity;
  description: string;
  enabled: boolean;
};

export const alertRules: AlertRule[] = [
  {
    id: 'error_rate',
    name: 'Error rate > 5% for 5 minutes',
    severity: 'high',
    description: 'Investigate increased error responses and recent deploys.',
    enabled: true
  },
  {
    id: 'critical_error',
    name: 'Critical/Fatal error detected',
    severity: 'critical',
    description: 'Immediate response required.',
    enabled: true
  },
  {
    id: 'p95_latency',
    name: 'P95 response time > 2s',
    severity: 'medium',
    description: 'Performance degradation detected.',
    enabled: true
  },
  {
    id: 'uptime',
    name: 'Service down > 1 minute',
    severity: 'critical',
    description: 'Health checks failing.',
    enabled: true
  },
  {
    id: 'db_pool',
    name: 'Database connection pool low',
    severity: 'high',
    description: 'Available DB connections < 2.',
    enabled: true
  },
  {
    id: 'memory',
    name: 'Memory usage > 80% limit',
    severity: 'medium',
    description: 'Memory pressure detected.',
    enabled: true
  },
  {
    id: 'cache_hit_rate',
    name: 'Cache hit rate < 50%',
    severity: 'low',
    description: 'Cache efficiency degraded.',
    enabled: true
  }
];
