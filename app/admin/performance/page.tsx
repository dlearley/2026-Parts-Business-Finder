import { AdminRealtimePanel } from '@/components/AdminRealtimePanel';

export default function PerformancePage() {
  return (
    <main style={{ padding: 24 }}>
      <h1>Performance</h1>
      <p>
        Prometheus metrics include <code>http_request_duration_seconds</code> and <code>http_request_total</code>. Hook these into Grafana for
        time-series charts.
      </p>

      <AdminRealtimePanel title="Detailed health (includes memory/disk)" endpoint="/api/health" intervalMs={15000} />

      <p style={{ marginTop: 16 }}>
        Raw metrics: <a href="/api/metrics">/api/metrics</a>
      </p>
    </main>
  );
}
