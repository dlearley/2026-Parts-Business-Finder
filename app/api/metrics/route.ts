import { exportPrometheusMetrics } from '@/lib/monitoring/metrics-export';

export const runtime = 'nodejs';

export async function GET() {
  const metrics = await exportPrometheusMetrics();
  return new Response(metrics, {
    status: 200,
    headers: {
      'content-type': 'text/plain; version=0.0.4; charset=utf-8',
      'cache-control': 'no-store'
    }
  });
}
