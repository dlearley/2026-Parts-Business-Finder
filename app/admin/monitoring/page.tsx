import { AdminRealtimePanel } from '@/components/AdminRealtimePanel';

export default function MonitoringPage() {
  return (
    <main style={{ padding: 24 }}>
      <h1>Monitoring</h1>
      <p>Real-time status overview (client-polled).</p>

      <AdminRealtimePanel title="Readiness" endpoint="/api/health/ready" intervalMs={5000} />
      <AdminRealtimePanel title="Detailed health" endpoint="/api/health" intervalMs={15000} />
      <AdminRealtimePanel title="Incidents" endpoint="/api/debug?mode=incidents" intervalMs={10000} />

      <p style={{ marginTop: 16 }}>
        Prometheus metrics: <a href="/api/metrics">/api/metrics</a>
      </p>
    </main>
  );
}
