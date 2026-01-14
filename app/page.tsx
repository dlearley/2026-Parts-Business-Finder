export default function HomePage() {
  return (
    <main style={{ padding: 24 }}>
      <h1>2026 Parts Business Finder</h1>
      <p>
        Observability foundation is installed. Explore admin dashboards under <code>/admin</code> and health endpoints under{' '}
        <code>/api/health</code>.
      </p>

      <ul>
        <li>
          <a href="/admin/monitoring">Monitoring dashboard</a>
        </li>
        <li>
          <a href="/admin/errors">Error dashboard</a>
        </li>
        <li>
          <a href="/admin/performance">Performance dashboard</a>
        </li>
        <li>
          <a href="/admin/health">Health dashboard</a>
        </li>
      </ul>
    </main>
  );
}
