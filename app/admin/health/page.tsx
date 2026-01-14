import { AdminRealtimePanel } from '@/components/AdminRealtimePanel';

export default function HealthDashboardPage() {
  return (
    <main style={{ padding: 24 }}>
      <h1>Health</h1>
      <p>Use these endpoints for load balancers and orchestration probes.</p>

      <ul>
        <li>
          Liveness: <a href="/api/health/live">/api/health/live</a>
        </li>
        <li>
          Readiness: <a href="/api/health/ready">/api/health/ready</a>
        </li>
        <li>
          Detailed: <a href="/api/health">/api/health</a>
        </li>
      </ul>

      <AdminRealtimePanel title="Readiness" endpoint="/api/health/ready" intervalMs={5000} />
      <AdminRealtimePanel title="Detailed" endpoint="/api/health" intervalMs={15000} />
    </main>
  );
}
