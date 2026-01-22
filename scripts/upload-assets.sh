#!/usr/bin/env bash
set -euo pipefail

ASSET_DIR="${ASSET_DIR:-${1:-dist}}"
ASSET_BUCKET="${ASSET_BUCKET:-}"
ASSET_PREFIX="${ASSET_PREFIX:-}"

if [[ -z "$ASSET_BUCKET" ]]; then
  echo "[upload-assets] ASSET_BUCKET is required (S3 bucket name)" >&2
  exit 2
fi

if [[ ! -d "$ASSET_DIR" ]]; then
  echo "[upload-assets] build directory not found: $ASSET_DIR" >&2
  exit 2
fi

if ! command -v aws >/dev/null 2>&1; then
  echo "[upload-assets] aws cli is required" >&2
  exit 2
fi

DEST="s3://${ASSET_BUCKET%/}/${ASSET_PREFIX#/}"
DEST="${DEST%/}"

CACHE_IMMUTABLE="public, max-age=31536000, immutable"
CACHE_REVISIONED="public, max-age=3600, must-revalidate"
CACHE_HTML="no-cache, no-store, must-revalidate"

echo "[upload-assets] uploading from $ASSET_DIR to $DEST"

echo "[upload-assets] uploading HTML (no-cache)"
aws s3 sync "$ASSET_DIR" "$DEST" \
  --exclude "*" \
  --include "*.html" \
  --cache-control "$CACHE_HTML" \
  --content-type "text/html" \
  --delete

if [[ -d "$ASSET_DIR/assets" ]]; then
  echo "[upload-assets] uploading hashed assets under assets/ (immutable)"
  aws s3 sync "$ASSET_DIR/assets" "$DEST/assets" \
    --cache-control "$CACHE_IMMUTABLE" \
    --delete
fi

echo "[upload-assets] uploading remaining files (revisioned)"
aws s3 sync "$ASSET_DIR" "$DEST" \
  --exclude "*.html" \
  --exclude "assets/*" \
  --cache-control "$CACHE_REVISIONED" \
  --delete

if [[ -n "${ASSET_MANIFEST_PATH:-}" && -f "$ASSET_MANIFEST_PATH" ]]; then
  echo "[upload-assets] uploading asset manifest: $ASSET_MANIFEST_PATH"
  aws s3 cp "$ASSET_MANIFEST_PATH" "$DEST/asset-manifest.json" \
    --cache-control "public, max-age=60, must-revalidate" \
    --content-type "application/json"
fi

echo "[upload-assets] done"
