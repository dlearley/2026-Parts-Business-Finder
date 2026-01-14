import { metricsRegistry } from './metrics';

export async function exportPrometheusMetrics(): Promise<string> {
  return await metricsRegistry.metrics();
}
