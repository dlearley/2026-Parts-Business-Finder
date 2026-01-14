import { logger } from '@/lib/logger/logger.service';

export async function profile<T>(name: string, fn: () => Promise<T>, context?: Record<string, unknown>): Promise<T> {
  const start = Date.now();
  try {
    const result = await fn();
    logger.info('Profiled operation', { name, duration: Date.now() - start, ...context });
    return result;
  } catch (error) {
    logger.error('Profiled operation failed', error, { name, duration: Date.now() - start, ...context });
    throw error;
  }
}
