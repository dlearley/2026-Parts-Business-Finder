import { initLogContextStorage } from '@/lib/logger/contextual';
import { logger } from '@/lib/logger/logger.service';
import { errorTracker, initSentry } from '@/lib/monitoring/sentry';

export async function register() {
  await initLogContextStorage();

  initSentry();
  logger.setErrorTracker(errorTracker);

  const { initTracing } = await import('@/lib/monitoring/tracing');
  await initTracing();
}
