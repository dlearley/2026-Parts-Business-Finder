#!/usr/bin/env node

const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

function parseArgs(argv) {
  const args = {};
  for (let i = 2; i < argv.length; i += 1) {
    const token = argv[i];
    if (!token.startsWith("--")) continue;
    const key = token.slice(2);
    const next = argv[i + 1];
    if (next && !next.startsWith("--")) {
      args[key] = next;
      i += 1;
    } else {
      args[key] = true;
    }
  }
  return args;
}

function listFilesRecursive(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...listFilesRecursive(full));
    else if (entry.isFile()) out.push(full);
  }
  return out;
}

function sha384Sri(filePath) {
  const hash = crypto.createHash("sha384").update(fs.readFileSync(filePath)).digest("base64");
  return `sha384-${hash}`;
}

function guessLogicalName(sourceKey) {
  const base = path.basename(sourceKey);
  return base.replace(/\.(ts|tsx|jsx)$/i, ".js");
}

function buildFromViteManifest({ buildDir, baseUrl, viteManifestPath }) {
  const manifest = JSON.parse(fs.readFileSync(viteManifestPath, "utf8"));
  const assets = {};
  const integrity = {};

  for (const [key, value] of Object.entries(manifest)) {
    if (!value || typeof value !== "object") continue;

    const fileRel = value.file;
    if (typeof fileRel === "string") {
      const fileAbs = path.join(buildDir, fileRel);
      if (fs.existsSync(fileAbs)) integrity[fileRel] = sha384Sri(fileAbs);
    }

    if (value.isEntry) {
      const logical = guessLogicalName(key);
      assets[logical] = `/${fileRel.replace(/^\/+/, "")}`;

      if (Array.isArray(value.css)) {
        for (const cssFile of value.css) {
          const cssAbs = path.join(buildDir, cssFile);
          if (fs.existsSync(cssAbs)) integrity[cssFile] = sha384Sri(cssAbs);

          const cssLogical = logical.replace(/\.js$/i, ".css");
          if (!assets[cssLogical]) assets[cssLogical] = `/${cssFile.replace(/^\/+/, "")}`;
        }
      }
    }

    if (Array.isArray(value.assets)) {
      for (const asset of value.assets) {
        const assetAbs = path.join(buildDir, asset);
        if (fs.existsSync(assetAbs)) integrity[asset] = sha384Sri(assetAbs);
      }
    }
  }

  const normalizedBaseUrl = baseUrl.replace(/\/$/, "");
  const cdn = {};
  for (const [logical, rel] of Object.entries(assets)) {
    cdn[logical] = `${normalizedBaseUrl}${rel}`;
  }

  return { assets, cdn, integrity };
}

function buildFromDirectory({ buildDir, baseUrl }) {
  const files = listFilesRecursive(buildDir);
  const assets = {};
  const integrity = {};
  for (const abs of files) {
    const rel = path.relative(buildDir, abs).split(path.sep).join("/");
    integrity[rel] = sha384Sri(abs);
    assets[rel] = `/${rel}`;
  }

  const normalizedBaseUrl = baseUrl.replace(/\/$/, "");
  const cdn = {};
  for (const [logical, rel] of Object.entries(assets)) {
    cdn[logical] = `${normalizedBaseUrl}${rel}`;
  }

  return { assets, cdn, integrity };
}

function main() {
  const args = parseArgs(process.argv);

  const buildDir = path.resolve(process.cwd(), args.dir || process.env.ASSET_BUILD_DIR || "dist");
  const outFile = path.resolve(process.cwd(), args.out || process.env.ASSET_MANIFEST_OUT || "asset-manifest.json");
  const baseUrl = args.baseUrl || process.env.ASSET_BASE_URL || "https://assets.partsfinder.com";

  if (!fs.existsSync(buildDir)) {
    console.error(`[manifest] build directory not found: ${buildDir}`);
    process.exit(2);
  }

  const viteManifestPath = path.join(buildDir, "manifest.json");
  const result = fs.existsSync(viteManifestPath)
    ? buildFromViteManifest({ buildDir, baseUrl, viteManifestPath })
    : buildFromDirectory({ buildDir, baseUrl });

  const version =
    args.version ||
    process.env.RELEASE_VERSION ||
    process.env.GITHUB_SHA?.slice(0, 7) ||
    "0.0.0";

  const payload = {
    assets: result.assets,
    cdn: result.cdn,
    version,
    timestamp: new Date().toISOString(),
    integrity: result.integrity
  };

  fs.writeFileSync(outFile, JSON.stringify(payload, null, 2));
  console.log(`[manifest] wrote ${outFile}`);
}

main();
