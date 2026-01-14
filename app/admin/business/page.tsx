export default function BusinessDashboardPage() {
  return (
    <main style={{ padding: 24 }}>
      <h1>Business Metrics</h1>
      <p>
        Business-specific metrics (registrations, searches, profiles) should be exported via Prometheus counters/gauges and charted in Grafana.
      </p>

      <ul>
        <li>Registrations / minute</li>
        <li>Searches / minute</li>
        <li>API key usage</li>
        <li>Active dealerships</li>
      </ul>

      <p style={{ marginTop: 16 }}>
        Metrics endpoint: <a href="/api/metrics">/api/metrics</a>
      </p>
    </main>
  );
}
