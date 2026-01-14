#!/bin/bash

set -e

MINUTES=${1:-5}

echo "📊 Deployment Monitoring"
echo "======================"
echo "Monitoring duration: ${MINUTES} minutes"
echo ""

BASE_URL=${BASE_URL:-https://parts-finder.example.com}

for ((i=1; i<=MINUTES; i++)); do
  echo "Minute $i/$MINUTES:"
  
  # Health check
  code=$(curl -s -o /dev/null -w "%{http_code}" "$BASE_URL/api/health" || echo "000")
  
  if [ "$code" != "200" ]; then
    echo "  ❌ Health check failed (HTTP $code)"
    echo "  🔄 Consider rolling back"
    exit 1
  fi
  
  # Response time check
  response_time=$(curl -s -o /dev/null -w "%{time_total}" "$BASE_URL" || echo "999")
  
  echo "  ✅ Health: OK"
  echo "  ⏱️  Response time: ${response_time}s"
  
  # Error rate check (basic)
  if command -v aws &> /dev/null && [ -n "${CLOUDWATCH_ALARM_NAME:-}" ]; then
    alarm_state=$(aws cloudwatch describe-alarms --alarm-names "$CLOUDWATCH_ALARM_NAME" --query 'MetricAlarms[0].StateValue' --output text 2>/dev/null || echo "UNKNOWN")
    echo "  📈 Alarm state: $alarm_state"
    
    if [ "$alarm_state" = "ALARM" ]; then
      echo "  ❌ Alarm triggered - rolling back recommended"
      exit 1
    fi
  fi
  
  sleep 60
done

echo ""
echo "✅ Monitoring complete - deployment appears stable"
exit 0
