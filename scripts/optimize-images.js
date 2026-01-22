#!/usr/bin/env node

const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");

function loadConfig() {
  const configPath = path.resolve(process.cwd(), process.env.IMAGE_OPT_CONFIG || "image-optimization.config.js");
  if (fs.existsSync(configPath)) return require(configPath);

  return {
    inputDir: "public/images",
    outputDir: "public/images/generated",
    widths: [320, 640, 1280],
    jpeg: { quality: 82, progressive: true },
    webp: { quality: 80 },
    avif: { quality: 50, speed: 6 },
    png: { compressionLevel: 9 }
  };
}

function existsCmd(cmd) {
  const res = spawnSync("bash", ["-lc", `command -v ${cmd} >/dev/null 2>&1`], { stdio: "ignore" });
  return res.status === 0;
}

function walk(dir) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const abs = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(abs));
    else if (entry.isFile()) out.push(abs);
  }
  return out;
}

async function optimizeWithSharp(config, files) {
  const sharp = require("sharp");

  for (const abs of files) {
    const ext = path.extname(abs).toLowerCase();
    if (![".jpg", ".jpeg", ".png"].includes(ext)) continue;

    const rel = path.relative(config.inputDir, abs);
    const baseName = rel.replace(/\.[^.]+$/, "");

    for (const width of config.widths) {
      const outDir = path.join(config.outputDir, path.dirname(rel));
      fs.mkdirSync(outDir, { recursive: true });

      const pipeline = sharp(abs).resize({ width, withoutEnlargement: true });

      const avifOut = path.join(outDir, `${baseName}-${width}w.avif`);
      await pipeline.clone().avif({ quality: config.avif.quality, speed: config.avif.speed }).toFile(avifOut);

      const webpOut = path.join(outDir, `${baseName}-${width}w.webp`);
      await pipeline.clone().webp({ quality: config.webp.quality }).toFile(webpOut);

      const jpegOut = path.join(outDir, `${baseName}-${width}w.jpg`);
      await pipeline
        .clone()
        .jpeg({ quality: config.jpeg.quality, progressive: config.jpeg.progressive })
        .toFile(jpegOut);
    }
  }
}

function optimizeWithCli(config, files) {
  const hasMagick = existsCmd("magick") || existsCmd("convert");
  const hasCwebp = existsCmd("cwebp");
  const hasAvif = existsCmd("avifenc");

  if (!hasMagick || !hasCwebp || !hasAvif) {
    console.error(
      "[optimize-images] no image tooling found. Install sharp (recommended) or magick + cwebp + avifenc."
    );
    process.exit(2);
  }

  const magickCmd = existsCmd("magick") ? "magick" : "convert";

  for (const abs of files) {
    const ext = path.extname(abs).toLowerCase();
    if (![".jpg", ".jpeg", ".png"].includes(ext)) continue;

    const rel = path.relative(config.inputDir, abs);
    const baseName = rel.replace(/\.[^.]+$/, "");

    for (const width of config.widths) {
      const outDir = path.join(config.outputDir, path.dirname(rel));
      fs.mkdirSync(outDir, { recursive: true });

      const tmpJpg = path.join(outDir, `${baseName}-${width}w.tmp.jpg`);
      spawnSync(magickCmd, [abs, "-resize", `${width}x>`, tmpJpg], { stdio: "inherit" });

      const avifOut = path.join(outDir, `${baseName}-${width}w.avif`);
      spawnSync("avifenc", ["--min", "0", "--max", "63", "--speed", String(config.avif.speed), tmpJpg, avifOut], {
        stdio: "inherit"
      });

      const webpOut = path.join(outDir, `${baseName}-${width}w.webp`);
      spawnSync("cwebp", ["-q", String(config.webp.quality), tmpJpg, "-o", webpOut], { stdio: "inherit" });

      const jpegOut = path.join(outDir, `${baseName}-${width}w.jpg`);
      fs.renameSync(tmpJpg, jpegOut);
    }
  }
}

async function main() {
  const config = loadConfig();
  config.inputDir = path.resolve(process.cwd(), config.inputDir);
  config.outputDir = path.resolve(process.cwd(), config.outputDir);

  const files = walk(config.inputDir);
  if (files.length === 0) {
    console.error(`[optimize-images] no files found in ${config.inputDir}`);
    process.exit(2);
  }

  fs.mkdirSync(config.outputDir, { recursive: true });

  try {
    require.resolve("sharp");
    await optimizeWithSharp(config, files);
    console.log(`[optimize-images] generated variants into ${config.outputDir}`);
    return;
  } catch (_) {
    optimizeWithCli(config, files);
    console.log(`[optimize-images] generated variants into ${config.outputDir}`);
  }
}

main().catch((err) => {
  console.error("[optimize-images] failed", err);
  process.exit(1);
});
