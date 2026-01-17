#!/bin/bash

set -e

TARGET_URL="https://api.parts-finder.com"
DURATION="300"
CONNECTIONS="100"
THREADS="4"

usage() {
    cat <<EOF
Usage: $0 [--url <target-url>] [--duration <seconds>] [--connections <num>] [--threads <num>]

Generate load to test auto-scaling behavior.

Requires: wrk (https://github.com/wg/wrk)

Options:
    --url           Target URL (default: https://api.parts-finder.com)
    --duration      Test duration in seconds (default: 300)
    --connections   Number of connections (default: 100)
    --threads       Number of threads (default: 4)
    -h, --help      Show help

Scenarios:
  1. Gradual ramp-up (1 -> 100 req/s)
  2. Sudden spike (10 -> 100 req/s)
  3. Drop test (100 -> 5 req/s)

Monitor HPA during test:
  watch -n 1 kubectl get hpa -n parts-finder

EOF
    exit 1
}

while [[ $# -gt 0 ]]; do
    case $1 in
        --url)
            TARGET_URL="$2"
            shift 2
            ;;
        --duration)
            DURATION="$2"
            shift 2
            ;;
        --connections)
            CONNECTIONS="$2"
            shift 2
            ;;
        --threads)
            THREADS="$2"
            shift 2
            ;;
        -h|--help)
            usage
            ;;
        *)
            echo "Unknown option: $1"
            usage
            ;;
    esac
done

if ! command -v wrk >/dev/null 2>&1; then
    echo "Error: wrk is required but not installed"
    echo "Install with: sudo apt-get install wrk"
    exit 1
fi

echo "Starting load test against $TARGET_URL"
echo "Duration: ${DURATION}s, Threads: $THREADS, Connections: $CONNECTIONS"

tmp_script=$(mktemp)
cat > "$tmp_script" <<'LUA'
-- Simple wrk script for API requests
math.randomseed(os.time())

request = function()
  local paths = {
    "/api/parts",
    "/api/search?q=brake",
    "/api/search?q=engine",
    "/api/categories"
  }
  local path = paths[math.random(#paths)]
  return wrk.format("GET", path)
end
LUA

# Phase 1: Warm-up / baseline
echo "Phase 1: Baseline traffic (10 connections, 30s)"
wrk -t"$THREADS" -c10 -d30s -s "$tmp_script" "$TARGET_URL" || true

# Phase 2: Spike
echo "Phase 2: Traffic spike ($CONNECTIONS connections, 60s)"
wrk -t"$THREADS" -c"$CONNECTIONS" -d60s -s "$tmp_script" "$TARGET_URL" || true

# Phase 3: Sustained load
echo "Phase 3: Sustained load ($CONNECTIONS connections, ${DURATION}s)"
wrk -t"$THREADS" -c"$CONNECTIONS" -d"${DURATION}s" -s "$tmp_script" "$TARGET_URL" || true

# Phase 4: Drop
echo "Phase 4: Traffic drop (5 connections, 120s)"
wrk -t"$THREADS" -c5 -d120s -s "$tmp_script" "$TARGET_URL" || true

rm -f "$tmp_script"

echo "Load test completed."
echo "Recommended follow-up commands:"
echo "  kubectl describe hpa parts-finder-api-hpa -n parts-finder"
echo "  kubectl get events -n parts-finder --sort-by=.metadata.creationTimestamp | tail -n 50"
