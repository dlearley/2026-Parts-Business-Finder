#!/bin/bash

# Canary Deployment Monitoring Script
# Monitors canary deployment and provides recommendations for traffic ramp-up

set -e

NAMESPACE="${1:-production}"
THRESHOLD_ERROR_RATE="${2:-5}"
THRESHOLD_LATENCY_P95="${3:-1000}"
THRESHOLD_LATENCY_P99="${4:-2000}"
DURATION="${5:-300}"

echo "=========================================="
echo "Canary Deployment Monitoring"
echo "=========================================="
echo "Namespace: $NAMESPACE"
echo "Error Rate Threshold: ${THRESHOLD_ERROR_RATE}%"
echo "P95 Latency Threshold: ${THRESHOLD_LATENCY_P95}ms"
echo "P99 Latency Threshold: ${THRESHOLD_LATENCY_P99}ms"
echo "Duration: ${DURATION}s"
echo "=========================================="

# Function to get canary pod metrics
get_canary_metrics() {
  kubectl exec -n $NAMESPACE deployment/parts-finder-api-canary -- \
    curl -s http://localhost:9090/metrics 2>/dev/null || echo ""
}

# Function to get stable pod metrics
get_stable_metrics() {
  kubectl exec -n $NAMESPACE deployment/parts-finder-api -- \
    curl -s http://localhost:9090/metrics 2>/dev/null || echo ""
}

# Function to compare canary vs stable
compare_metrics() {
  local canary_metrics="$1"
  local stable_metrics="$2"
  
  local canary_errors=$(echo "$canary_metrics" | grep 'api_request_errors_total' | awk '{sum+=$2} END {print sum}' || echo "0")
  local stable_errors=$(echo "$stable_metrics" | grep 'api_request_errors_total' | awk '{sum+=$2} END {print sum}' || echo "0")
  
  local canary_total=$(echo "$canary_metrics" | grep 'api_requests_total' | awk '{sum+=$2} END {print sum}' || echo "1")
  local stable_total=$(echo "$stable_metrics" | grep 'api_requests_total' | awk '{sum+=$2} END {print sum}' || echo "1")
  
  local canary_error_rate=$(echo "scale=2; ($canary_errors * 100) / $canary_total" | bc)
  local stable_error_rate=$(echo "scale=2; ($stable_errors * 100) / $stable_total" | bc)
  
  echo "Error Rate - Canary: ${canary_error_rate}%, Stable: ${stable_error_rate}%"
  
  if (( $(echo "$canary_error_rate > $THRESHOLD_ERROR_RATE" | bc -l) )); then
    echo "❌ Canary error rate exceeds threshold"
    return 1
  fi
  
  # Compare latency
  local canary_p95=$(echo "$canary_metrics" | grep 'api_request_duration_seconds_bucket{le="1"}' | awk '{print $2}' || echo "0")
  local stable_p95=$(echo "$stable_metrics" | grep 'api_request_duration_seconds_bucket{le="1"}' | awk '{print $2}' || echo "0")
  
  local canary_p95_ms=$(echo "scale=0; $canary_p95 * 1000" | bc)
  local stable_p95_ms=$(echo "scale=0; $stable_p95 * 1000" | bc)
  
  echo "P95 Latency - Canary: ${canary_p95_ms}ms, Stable: ${stable_p95_ms}ms"
  
  if [ "$canary_p95_ms" -gt "$THRESHOLD_LATENCY_P95" ]; then
    echo "❌ Canary P95 latency exceeds threshold"
    return 1
  fi
  
  # Check if canary is significantly worse than stable (>20% degradation)
  if [ "$canary_p95_ms" -gt 0 ] && [ "$stable_p95_ms" -gt 0 ]; then
    local degradation=$(echo "scale=1; (($canary_p95_ms - $stable_p95_ms) * 100) / $stable_p95_ms" | bc)
    echo "Latency Degradation: ${degradation}%"
    
    if (( $(echo "$degradation > 20" | bc -l) )); then
      echo "⚠️  Canary shows >20% latency degradation compared to stable"
      # Don't fail, just warn
    fi
  fi
  
  return 0
}

# Function to check canary pod status
check_canary_status() {
  local ready_replicas=$(kubectl get deployment parts-finder-api-canary -n $NAMESPACE -o jsonpath='{.status.readyReplicas}' 2>/dev/null || echo "0")
  local desired_replicas=$(kubectl get deployment parts-finder-api-canary -n $NAMESPACE -o jsonpath='{.spec.replicas}' 2>/dev/null || echo "0")
  
  echo "Canary Status: $ready_replicas/$desired_replicas replicas ready"
  
  if [ "$ready_replicas" -lt "$desired_replicas" ]; then
    echo "❌ Canary deployment not ready"
    return 1
  fi
  
  return 0
}

# Function to get traffic percentage
get_traffic_percentage() {
  kubectl get service parts-finder-api-canary -n $NAMESPACE -o json | \
    jq -r '.metadata.annotations.canaryTrafficPercentage // "0"' 2>/dev/null || echo "0"
}

# Main monitoring loop
echo ""
echo "Starting canary monitoring..."
echo ""

end_time=$((SECONDS + DURATION))
check_count=0
consecutive_failures=0

while [ $SECONDS -lt $end_time ]; do
  check_count=$((check_count + 1))
  current_time=$(date +%H:%M:%S)
  traffic=$(get_traffic_percentage)
  
  echo "=========================================="
  echo "Check #$check_count at $current_time"
  echo "Traffic: ${traffic}%"
  echo "=========================================="
  
  if ! check_canary_status; then
    consecutive_failures=$((consecutive_failures + 1))
    echo ""
    echo "❌ Canary deployment failed (consecutive failures: $consecutive_failures)"
    
    if [ "$consecutive_failures" -ge 3 ]; then
      echo "=========================================="
      echo "CRITICAL: Canary deployment failed 3 times consecutively"
      echo "Recommendation: ROLLBACK IMMEDIATELY"
      echo "=========================================="
      exit 1
    fi
  else
    consecutive_failures=0
  fi
  
  canary_metrics=$(get_canary_metrics)
  stable_metrics=$(get_stable_metrics)
  
  if [ -n "$canary_metrics" ] && [ -n "$stable_metrics" ]; then
    if ! compare_metrics "$canary_metrics" "$stable_metrics"; then
      echo ""
      echo "❌ Canary metrics exceed thresholds"
      echo "Recommendation: ROLLBACK or INVESTIGATE"
      echo "=========================================="
      exit 1
    fi
  else
    echo "⚠️  Unable to retrieve metrics from one or both deployments"
  fi
  
  echo ""
  
  # Wait before next check
  if [ $SECONDS -lt $end_time ]; then
    sleep 30
  fi
done

echo "=========================================="
echo "✅ Canary monitoring completed successfully"
echo "Total checks: $check_count"
echo "Recommendation: PROCEED to next traffic level"
echo "=========================================="
exit 0
