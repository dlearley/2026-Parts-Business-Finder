import { AdminRealtimePanel } from '@/components/AdminRealtimePanel';

export default function ErrorsPage() {
  return (
    <main style={{ padding: 24 }}>
      <h1>Errors</h1>
      <p>
        Error tracking is wired through the shared logger. In production, configure <code>SENTRY_DSN</code> to capture exceptions.
      </p>

      <AdminRealtimePanel title="Debug echo" endpoint="/api/debug?mode=echo" intervalMs={10000} />

      <p style={{ marginTop: 16 }}>
        Tip: use the <code>x-request-id</code> header to correlate client errors, API responses, and logs.
      </p>
    </main>
  );
}
