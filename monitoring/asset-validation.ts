import crypto from "node:crypto";
import fs from "node:fs";

export interface AssetManifest {
  assets: Record<string, string>;
  integrity?: Record<string, string>;
  version?: string;
  timestamp?: string;
}

function sha384Sri(buf: ArrayBuffer): string {
  const hash = crypto.createHash("sha384").update(Buffer.from(buf)).digest("base64");
  return `sha384-${hash}`;
}

async function loadManifest(source: string): Promise<AssetManifest> {
  if (source.startsWith("http://") || source.startsWith("https://")) {
    const res = await fetch(source, { cache: "no-store" });
    if (!res.ok) throw new Error(`failed to fetch manifest: ${res.status}`);
    return (await res.json()) as AssetManifest;
  }

  return JSON.parse(fs.readFileSync(source, "utf8")) as AssetManifest;
}

export async function validateAssets(opts: {
  manifestSource: string;
  baseUrl?: string;
  maxAssets?: number;
}): Promise<{ ok: boolean; checked: number; failed: number }> {
  const manifest = await loadManifest(opts.manifestSource);
  const integrity = manifest.integrity ?? {};

  const entries = Object.entries(integrity);
  const max = typeof opts.maxAssets === "number" ? opts.maxAssets : entries.length;
  const toCheck = entries.slice(0, Math.max(0, max));

  let failed = 0;
  for (const [relPath, expected] of toCheck) {
    const url = (opts.baseUrl ?? "https://assets.partsfinder.com").replace(/\/$/, "") + "/" + relPath.replace(/^\//, "");
    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) {
      failed += 1;
      continue;
    }

    const buf = await res.arrayBuffer();
    const actual = sha384Sri(buf);
    if (actual !== expected) failed += 1;
  }

  return { ok: failed === 0, checked: toCheck.length, failed };
}

async function main() {
  const manifestSource =
    process.env.ASSET_MANIFEST_SOURCE ||
    (fs.existsSync("asset-manifest.json") ? "asset-manifest.json" : "https://assets.partsfinder.com/asset-manifest.json");
  const baseUrl = process.env.ASSET_BASE_URL || "https://assets.partsfinder.com";
  const maxAssets = process.env.ASSET_VALIDATE_MAX ? Number(process.env.ASSET_VALIDATE_MAX) : 50;

  const result = await validateAssets({ manifestSource, baseUrl, maxAssets });
  process.stdout.write(`${JSON.stringify(result)}\n`);
  if (!result.ok) process.exit(1);
}

if (require.main === module) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
