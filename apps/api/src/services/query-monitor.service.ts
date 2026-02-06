import { logger } from './logger.service';
import client from 'prom-client';
import { register } from './metrics.service';

const dbQueryDuration = new client.Histogram({
  name: 'db_query_duration_seconds',
  help: 'Duration of database queries in seconds',
  labelNames: ['model', 'operation'],
  buckets: [0.001, 0.005, 0.01, 0.05, 0.1, 0.5, 1],
});

register.registerMetric(dbQueryDuration);

export const monitorPrismaQuery = async (model: string, operation: string, query: () => Promise<any>) => {
  const start = process.hrtime();
  try {
    const result = await query();
    const duration = process.hrtime(start);
    const durationInSeconds = duration[0] + duration[1] / 1e9;
    
    dbQueryDuration.observe({ model, operation }, durationInSeconds);
    
    if (durationInSeconds > 0.5) {
      logger.warn('Slow database query detected', {
        model,
        operation,
        duration: durationInSeconds,
      });
    }
    
    return result;
  } catch (error) {
    logger.error('Database query failed', { model, operation, error });
    throw error;
  }
};
