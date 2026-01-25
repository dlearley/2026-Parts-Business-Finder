#!/usr/bin/env bash
set -euo pipefail

: "${BASE_URL:?BASE_URL is required (e.g. https://api.example.com)}"
: "${ENDPOINTS_FILE:?ENDPOINTS_FILE is required (path to endpoints file)}"

AUTHORIZATION_HEADER="${AUTHORIZATION:-}"

# CSV header
echo "timestamp,method,path,status_code,total_time_ms"

while IFS= read -r line; do
  # Skip comments/empty lines
  [[ -z "${line}" ]] && continue
  [[ "${line}" =~ ^# ]] && continue

  method="$(echo "${line}" | awk '{print $1}')"
  path="$(echo "${line}" | awk '{print $2}')"

  if [[ -z "${method}" || -z "${path}" ]]; then
    continue
  fi

  url="${BASE_URL%/}${path}"

  headers=("-H" "Accept: application/json")
  if [[ -n "${AUTHORIZATION_HEADER}" ]]; then
    headers+=("-H" "Authorization: ${AUTHORIZATION_HEADER}")
  fi

  # curl timings: time_total in seconds with decimals
  # shellcheck disable=SC2068
  result="$(curl -s -o /dev/null -w "%{http_code} %{time_total}" -X "${method}" ${headers[@]} "${url}" || echo "000 0")"

  status_code="$(echo "${result}" | awk '{print $1}')"
  time_total_s="$(echo "${result}" | awk '{print $2}')"

  # Convert seconds to ms (integer)
  time_ms="$(awk -v t="${time_total_s}" 'BEGIN { printf "%d", (t * 1000) }')"

  ts="$(date -u +"%Y-%m-%dT%H:%M:%SZ")"
  echo "${ts},${method},${path},${status_code},${time_ms}"

done < "${ENDPOINTS_FILE}"
