import fs from "node:fs";

interface Report {
  timestamp: string;
  results: Array<{
    name: string;
    url: string;
    ok: boolean;
    status?: number;
    latencyMs?: number;
    cache?: { provider?: string; status?: string };
  }>;
  summary: {
    ok: boolean;
    total: number;
    failed: number;
    p95LatencyMs?: number;
    avgLatencyMs?: number;
    cacheHitRatio?: number;
  };
}

function escLabel(s: string): string {
  return s.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/\"/g, "\\\"");
}

function cacheHit(status?: string): number {
  if (!status) return 0;
  return status.toLowerCase().includes("hit") ? 1 : 0;
}

export function reportToPrometheus(report: Report): string {
  const lines: string[] = [];

  lines.push("# HELP cdn_health_ok 1 if the overall CDN health check succeeded");
  lines.push("# TYPE cdn_health_ok gauge");
  lines.push(`cdn_health_ok ${report.summary.ok ? 1 : 0}`);

  lines.push("# HELP cdn_p95_latency_ms p95 latency in milliseconds for successful checks");
  lines.push("# TYPE cdn_p95_latency_ms gauge");
  if (typeof report.summary.p95LatencyMs === "number") lines.push(`cdn_p95_latency_ms ${report.summary.p95LatencyMs}`);

  lines.push("# HELP cdn_avg_latency_ms average latency in milliseconds for successful checks");
  lines.push("# TYPE cdn_avg_latency_ms gauge");
  if (typeof report.summary.avgLatencyMs === "number") lines.push(`cdn_avg_latency_ms ${report.summary.avgLatencyMs}`);

  lines.push("# HELP cdn_cache_hit_ratio cache hit ratio across checks that expose cache headers");
  lines.push("# TYPE cdn_cache_hit_ratio gauge");
  if (typeof report.summary.cacheHitRatio === "number") lines.push(`cdn_cache_hit_ratio ${report.summary.cacheHitRatio}`);

  lines.push("# HELP cdn_check_latency_ms request latency per check");
  lines.push("# TYPE cdn_check_latency_ms gauge");

  lines.push("# HELP cdn_check_ok 1 if a single check succeeded");
  lines.push("# TYPE cdn_check_ok gauge");

  lines.push("# HELP cdn_check_cache_hit 1 if a single check was served from CDN cache");
  lines.push("# TYPE cdn_check_cache_hit gauge");

  for (const r of report.results) {
    const labels = `{name="${escLabel(r.name)}",url="${escLabel(r.url)}"}`;
    lines.push(`cdn_check_ok${labels} ${r.ok ? 1 : 0}`);
    if (typeof r.latencyMs === "number") lines.push(`cdn_check_latency_ms${labels} ${r.latencyMs}`);
    lines.push(`cdn_check_cache_hit${labels} ${cacheHit(r.cache?.status)}`);
  }

  return lines.join("\n") + "\n";
}

function main() {
  const inputPath = process.env.CDN_REPORT_PATH || process.argv[2];

  const raw = inputPath ? fs.readFileSync(inputPath, "utf8") : fs.readFileSync(0, "utf8");
  const report = JSON.parse(raw) as Report;

  process.stdout.write(reportToPrometheus(report));
}

if (require.main === module) main();
