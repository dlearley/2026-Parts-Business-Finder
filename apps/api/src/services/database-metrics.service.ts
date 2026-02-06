import client from 'prom-client';
import { register } from './metrics.service';

export const dbConnectionPoolGauge = new client.Gauge({
  name: 'db_connection_pool_size',
  help: 'Number of active database connections',
  labelNames: ['state'], // e.g., active, idle
});

export const slowQueriesCounter = new client.Counter({
  name: 'db_slow_queries_total',
  help: 'Total number of slow database queries',
});

register.registerMetric(dbConnectionPoolGauge);
register.registerMetric(slowQueriesCounter);

export class DatabaseMetricsCollector {
  static updateConnectionPool(active: number, idle: number) {
    dbConnectionPoolGauge.set({ state: 'active' }, active);
    dbConnectionPoolGauge.set({ state: 'idle' }, idle);
  }

  static incrementSlowQueries() {
    slowQueriesCounter.inc();
  }
}
