import { performance } from "node:perf_hooks";

export interface CDNCheckTarget {
  name: string;
  url: string;
  method?: "GET" | "HEAD";
}

export interface CDNCheckResult {
  name: string;
  url: string;
  ok: boolean;
  status?: number;
  latencyMs?: number;
  cache?: {
    provider?: "cloudflare" | "cloudfront" | "unknown";
    status?: string;
    age?: number;
  };
  error?: string;
}

export interface CDNHealthReport {
  timestamp: string;
  results: CDNCheckResult[];
  summary: {
    ok: boolean;
    total: number;
    failed: number;
    p95LatencyMs?: number;
    avgLatencyMs?: number;
    cacheHitRatio?: number;
  };
}

function percentile(values: number[], p: number): number | undefined {
  if (values.length === 0) return undefined;
  const sorted = [...values].sort((a, b) => a - b);
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.floor(sorted.length * p)));
  return sorted[idx];
}

function detectCache(headers: Headers): CDNCheckResult["cache"] {
  const cf = headers.get("cf-cache-status");
  if (cf) {
    const age = headers.get("age");
    return {
      provider: "cloudflare",
      status: cf,
      age: age ? Number(age) : undefined
    };
  }

  const xCache = headers.get("x-cache");
  if (xCache) {
    const age = headers.get("age");
    return {
      provider: "cloudfront",
      status: xCache,
      age: age ? Number(age) : undefined
    };
  }

  return {
    provider: "unknown",
    status: undefined,
    age: undefined
  };
}

function isCacheHit(cache: CDNCheckResult["cache"]): boolean {
  if (!cache?.status) return false;
  const s = cache.status.toLowerCase();
  return s.includes("hit");
}

export async function runCdnHealthCheck(targets: CDNCheckTarget[], attempts = 2): Promise<CDNHealthReport> {
  const results: CDNCheckResult[] = [];

  for (const target of targets) {
    for (let i = 0; i < attempts; i += 1) {
      const method = target.method ?? "GET";
      const started = performance.now();

      try {
        const res = await fetch(target.url, {
          method,
          redirect: "follow",
          cache: "no-store",
          headers: {
            "cache-control": "no-cache"
          }
        });

        const ended = performance.now();
        results.push({
          name: target.name,
          url: target.url,
          ok: res.ok,
          status: res.status,
          latencyMs: Math.round((ended - started) * 100) / 100,
          cache: detectCache(res.headers)
        });
      } catch (err) {
        const ended = performance.now();
        results.push({
          name: target.name,
          url: target.url,
          ok: false,
          latencyMs: Math.round((ended - started) * 100) / 100,
          error: err instanceof Error ? err.message : String(err)
        });
      }
    }
  }

  const latencies = results.filter((r) => r.ok && typeof r.latencyMs === "number").map((r) => r.latencyMs as number);
  const avgLatencyMs = latencies.length ? latencies.reduce((a, b) => a + b, 0) / latencies.length : undefined;
  const p95LatencyMs = percentile(latencies, 0.95);

  const cacheable = results.filter((r) => r.ok && r.cache?.provider !== "unknown");
  const hits = cacheable.filter((r) => isCacheHit(r.cache)).length;
  const cacheHitRatio = cacheable.length ? hits / cacheable.length : undefined;

  const failed = results.filter((r) => !r.ok).length;

  return {
    timestamp: new Date().toISOString(),
    results,
    summary: {
      ok: failed === 0,
      total: results.length,
      failed,
      p95LatencyMs,
      avgLatencyMs,
      cacheHitRatio
    }
  };
}

function parseTargetsFromEnv(): CDNCheckTarget[] {
  const fromEnv = process.env.CDN_HEALTH_URLS;
  if (fromEnv) {
    return fromEnv
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
      .map((url) => ({ name: url, url }));
  }

  return [
    { name: "assets-manifest", url: "https://assets.partsfinder.com/asset-manifest.json", method: "GET" },
    { name: "assets-root", url: "https://assets.partsfinder.com/", method: "HEAD" },
    { name: "api-health", url: "https://api.partsfinder.com/health", method: "GET" }
  ];
}

async function main() {
  const targets = parseTargetsFromEnv();
  const attempts = process.env.CDN_HEALTH_ATTEMPTS ? Number(process.env.CDN_HEALTH_ATTEMPTS) : 2;
  const maxP95 = process.env.CDN_HEALTH_MAX_P95_MS ? Number(process.env.CDN_HEALTH_MAX_P95_MS) : 500;

  const report = await runCdnHealthCheck(targets, attempts);
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);

  if (!report.summary.ok) process.exit(1);
  if (typeof report.summary.p95LatencyMs === "number" && report.summary.p95LatencyMs > maxP95) process.exit(1);
}

if (require.main === module) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
