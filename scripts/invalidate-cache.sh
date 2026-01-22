#!/usr/bin/env bash
set -euo pipefail

PATHS_ARG="${1:-/*}"

purge_cloudflare() {
  local zone_id="$1"
  local token="$2"

  local body
  if [[ "$PATHS_ARG" == "PURGE_EVERYTHING" ]]; then
    body='{"purge_everything":true}'
  else
    IFS=',' read -r -a paths <<<"$PATHS_ARG"
    local files=()
    for p in "${paths[@]}"; do
      p="${p## }"
      p="${p%% }"
      if [[ "$p" == http* ]]; then
        files+=("\"$p\"")
      else
        files+=("\"https://assets.partsfinder.com${p}\"")
      fi
    done
    body="{\"files\":[${files[*]}]}"
  fi

  curl -fsS -X POST "https://api.cloudflare.com/client/v4/zones/${zone_id}/purge_cache" \
    -H "Authorization: Bearer ${token}" \
    -H "Content-Type: application/json" \
    --data "$body" \
    >/dev/null
}

invalidate_cloudfront() {
  local distribution_id="$1"

  if ! command -v aws >/dev/null 2>&1; then
    echo "[invalidate-cache] aws cli is required for CloudFront invalidation" >&2
    exit 2
  fi

  local paths
  if [[ "$PATHS_ARG" == "PURGE_EVERYTHING" ]]; then
    paths='/*'
  else
    paths="$PATHS_ARG"
  fi

  IFS=',' read -r -a arr <<<"$paths"
  local args=()
  for p in "${arr[@]}"; do
    args+=("$p")
  done

  aws cloudfront create-invalidation --distribution-id "$distribution_id" --paths "${args[@]}" >/dev/null
}

if [[ -n "${CLOUDFLARE_ZONE_ID:-}" && -n "${CLOUDFLARE_API_TOKEN:-}" ]]; then
  echo "[invalidate-cache] purging Cloudflare cache ($PATHS_ARG)"
  purge_cloudflare "$CLOUDFLARE_ZONE_ID" "$CLOUDFLARE_API_TOKEN"
fi

if [[ -n "${CLOUDFRONT_DISTRIBUTION_ID:-}" ]]; then
  echo "[invalidate-cache] creating CloudFront invalidation ($PATHS_ARG)"
  invalidate_cloudfront "$CLOUDFRONT_DISTRIBUTION_ID"
fi

if [[ -z "${CLOUDFLARE_ZONE_ID:-}" && -z "${CLOUDFRONT_DISTRIBUTION_ID:-}" ]]; then
  echo "[invalidate-cache] no CDN configured. Set CLOUDFLARE_ZONE_ID/CLOUDFLARE_API_TOKEN and/or CLOUDFRONT_DISTRIBUTION_ID" >&2
  exit 2
fi

echo "[invalidate-cache] done"
