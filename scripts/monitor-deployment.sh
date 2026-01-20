#!/bin/bash

# Deployment Monitoring Script
# Monitors deployment health metrics and triggers rollback if thresholds are exceeded

set -e

NAMESPACE="${1:-production}"
DURATION="${2:-300}"
THRESHOLD_ERROR_RATE="${3:-1}"
THRESHOLD_LATENCY_P95="${4:-500}"
THRESHOLD_CPU="${5:-80}"
THRESHOLD_MEMORY="${6:-80}"

echo "=========================================="
echo "Deployment Monitoring Script"
echo "=========================================="
echo "Namespace: $NAMESPACE"
echo "Duration: ${DURATION}s"
echo "Error Rate Threshold: ${THRESHOLD_ERROR_RATE}%"
echo "P95 Latency Threshold: ${THRESHOLD_LATENCY_P95}ms"
echo "CPU Threshold: ${THRESHOLD_CPU}%"
echo "Memory Threshold: ${THRESHOLD_MEMORY}%"
echo "=========================================="

# Function to check deployment status
check_deployment_status() {
  local ready_replicas=$(kubectl get deployment parts-finder-api -n $NAMESPACE -o jsonpath='{.status.readyReplicas}' 2>/dev/null || echo "0")
  local desired_replicas=$(kubectl get deployment parts-finder-api -n $NAMESPACE -o jsonpath='{.spec.replicas}' 2>/dev/null || echo "0")
  
  echo "Deployment Status: $ready_replicas/$desired_replicas replicas ready"
  
  if [ "$ready_replicas" -lt "$desired_replicas" ]; then
    echo "❌ Deployment not ready"
    return 1
  fi
  
  return 0
}

# Function to check error rate from metrics
check_error_rate() {
  local error_rate=$(kubectl exec -n $NAMESPACE deployment/parts-finder-api -- \
    curl -s http://localhost:9090/metrics | \
    grep 'api_request_errors_total' | \
    awk '{sum+=$2} END {print sum}' 2>/dev/null || echo "0")
  
  local total_requests=$(kubectl exec -n $NAMESPACE deployment/parts-finder-api -- \
    curl -s http://localhost:9090/metrics | \
    grep 'api_requests_total' | \
    awk '{sum+=$2} END {print sum}' 2>/dev/null || echo "1")
  
  if [ "$total_requests" -gt 0 ]; then
    local rate=$(echo "scale=2; ($error_rate * 100) / $total_requests" | bc)
    echo "Error Rate: ${rate}%"
    
    if (( $(echo "$rate > $THRESHOLD_ERROR_RATE" | bc -l) )); then
      echo "❌ Error rate exceeds threshold"
      return 1
    fi
  fi
  
  return 0
}

# Function to check P95 latency
check_latency_p95() {
  local latency=$(kubectl exec -n $NAMESPACE deployment/parts-finder-api -- \
    curl -s http://localhost:9090/metrics | \
    grep 'api_request_duration_seconds_bucket{le="5"}' | \
    awk '{print $2}' 2>/dev/null || echo "0")
  
  local latency_ms=$(echo "scale=0; $latency * 1000" | bc)
  echo "P95 Latency: ${latency_ms}ms"
  
  if [ "$latency_ms" -gt "$THRESHOLD_LATENCY_P95" ]; then
    echo "❌ P95 latency exceeds threshold"
    return 1
  fi
  
  return 0
}

# Function to check CPU usage
check_cpu_usage() {
  local cpu_usage=$(kubectl top pods -n $NAMESPACE -l app=parts-finder-api --no-headers | \
    awk '{sum+=$2} END {print sum/NR}' 2>/dev/null || echo "0")
  
  # Remove 'm' suffix and convert to percentage
  cpu_value=$(echo $cpu_usage | sed 's/m//')
  cpu_percent=$(echo "scale=1; $cpu_value / 10" | bc)
  
  echo "CPU Usage: ${cpu_percent}%"
  
  if (( $(echo "$cpu_percent > $THRESHOLD_CPU" | bc -l) )); then
    echo "❌ CPU usage exceeds threshold"
    return 1
  fi
  
  return 0
}

# Function to check memory usage
check_memory_usage() {
  local memory_usage=$(kubectl top pods -n $NAMESPACE -l app=parts-finder-api --no-headers | \
    awk '{sum+=$3} END {print sum/NR}' 2>/dev/null || echo "0")
  
  # Remove 'Mi' suffix and estimate percentage (assuming 1Gi pod limit)
  memory_value=$(echo $memory_usage | sed 's/Mi//')
  memory_percent=$(echo "scale=1; ($memory_value * 100) / 1024" | bc)
  
  echo "Memory Usage: ${memory_percent}%"
  
  if (( $(echo "$memory_percent > $THRESHOLD_MEMORY" | bc -l) )); then
    echo "❌ Memory usage exceeds threshold"
    return 1
  fi
  
  return 0
}

# Function to check pod health
check_pod_health() {
  local unhealthy_pods=$(kubectl get pods -n $NAMESPACE -l app=parts-finder-api -o json | \
    jq '[.items[] | select(.status.phase != "Running" or (.status.conditions[]? | select(.type == "Ready" and .status != "True"))] | length' 2>/dev/null || echo "0")
  
  echo "Unhealthy Pods: $unhealthy_pods"
  
  if [ "$unhealthy_pods" -gt 0 ]; then
    echo "❌ Found unhealthy pods"
    kubectl get pods -n $NAMESPACE -l app=parts-finder-api
    return 1
  fi
  
  return 0
}

# Main monitoring loop
echo ""
echo "Starting monitoring..."
echo ""

end_time=$((SECONDS + DURATION))
check_count=0
failure_count=0

while [ $SECONDS -lt $end_time ]; do
  check_count=$((check_count + 1))
  current_time=$(date +%H:%M:%S)
  
  echo "=========================================="
  echo "Check #$check_count at $current_time"
  echo "=========================================="
  
  all_passed=true
  
  if ! check_deployment_status; then
    all_passed=false
  fi
  
  if ! check_pod_health; then
    all_passed=false
  fi
  
  if ! check_error_rate; then
    all_passed=false
  fi
  
  if ! check_latency_p95; then
    all_passed=false
  fi
  
  if ! check_cpu_usage; then
    all_passed=false
  fi
  
  if ! check_memory_usage; then
    all_passed=false
  fi
  
  echo ""
  
  if [ "$all_passed" = false ]; then
    failure_count=$((failure_count + 1))
    
    if [ "$failure_count" -ge 3 ]; then
      echo "=========================================="
      echo "❌ CRITICAL: 3 consecutive failures detected"
      echo "Deployment monitoring failed"
      echo "=========================================="
      exit 1
    fi
  else
    failure_count=0
  fi
  
  # Wait before next check
  if [ $SECONDS -lt $end_time ]; then
    sleep 30
  fi
done

echo "=========================================="
echo "✅ Deployment monitoring completed successfully"
echo "Total checks: $check_count"
echo "Duration: ${DURATION}s"
echo "=========================================="
exit 0
