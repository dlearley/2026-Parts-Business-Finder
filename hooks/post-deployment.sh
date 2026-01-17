#!/bin/bash
set -euo pipefail

# Post-Deployment Hook Script
# This script runs after deployment completes to update status and notify

# Default parameters
ENVIRONMENT="production"
DEPLOYMENT_TYPE="production"
VERSION=""
STRATEGY="blue-green"
STATUS="success"
NAMESPACE="parts-finder"
KUBE_CONTEXT=""
DURATION=""
SLACK_WEBHOOK="${SLACK_WEBHOOK_URL:-}"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Logging function
log() {
    echo -e "${BLUE}[$(date +'%Y-%m-%d %H:%M:%S')]${NC} $1"
}

error() {
    echo -e "${RED}[ERROR]${NC} $1" >&2
}

success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

# Parse command line arguments
while [[ $# -gt 0 ]]; do
    case $1 in
        --environment)
            ENVIRONMENT="$2"
            shift 2
            ;;
        --deployment-type)
            DEPLOYMENT_TYPE="$2"
            shift 2
            ;;
        --version)
            VERSION="$2"
            shift 2
            ;;
        --strategy)
            STRATEGY="$2"
            shift 2
            ;;
        --status)
            STATUS="$2"
            shift 2
            ;;
        --namespace)
            NAMESPACE="$2"
            shift 2
            ;;
        --kube-context)
            KUBE_CONTEXT="$2"
            shift 2
            ;;
        --duration)
            DURATION="$2"
            shift 2
            ;;
        --help)
            echo "Usage: $0 [options]"
            echo "Options:"
            echo "  --environment <env>      Environment (staging/production)"
            echo "  --deployment-type <type>  Type of deployment (staging/production)"
            echo "  --version <version>      Version deployed"
            echo "  --strategy <strategy>   Deployment strategy used"
            echo "  --status <status>        Deployment status (success/failure/rollback)"
            echo "  --namespace <ns>         Kubernetes namespace"
            echo "  --duration <seconds>     Deployment duration in seconds"
            exit 0
            ;;
        *)
            error "Unknown option: $1"
            exit 1
            ;;
    esac
done

# Set kubectl context if provided
if [[ -n "$KUBE_CONTEXT" ]]; then
    kubectl config use-context "$KUBE_CONTEXT"
fi

# Set namespace based on environment
NAMESPACE="$ENVIRONMENT"

log "Starting post-deployment hook"
log "Environment: $ENVIRONMENT"
log "Deployment type: $DEPLOYMENT_TYPE"
log "Version: $VERSION"
log "Strategy: $STRATEGY"
log "Status: $STATUS"
log "Namespace: $NAMESPACE"
log "Duration: ${DURATION:-N/A}s"

# Step 1: Load deployment info from pre-deployment hook
log "Loading deployment information..."

if [[ -f "deployment-info.json" ]]; then
    DEPLOYMENT_ID=$(jq -r '.deployment_id' deployment-info.json)
    DEPLOYMENT_START_TIME=$(jq -r '.start_time' deployment-info.json)
    MONITORING_SESSION=$(jq -r '.monitoring_session' deployment-info.json)
    DEPLOYMENT_LOCK_FILE=$(jq -r '.lock_file' deployment-info.json)
else
    DEPLOYMENT_ID="deploy-$(date +%Y%m%d-%H%M%S)"
    DEPLOYMENT_START_TIME=$(date -Iseconds)
    MONITORING_SESSION="unknown"
    DEPLOYMENT_LOCK_FILE="deployment-lock-${NAMESPACE}.lock"
    warning "deployment-info.json not found, using default values"
fi

# Step 2: Update deployment status
log "Updating deployment status..."

DEPLOYMENT_END_TIME=$(date +%s)
DEPLOYMENT_END_ISO=$(date -Iseconds)

if [[ -z "$DURATION" ]]; then
    DURATION=$((DEPLOYMENT_END_TIME - $(date -d "$DEPLOYMENT_START_TIME" +%s)))
fi

cat > post-deployment-update.json <<EOF
{
  "deployment_id": "$DEPLOYMENT_ID",
  "timestamp": "$DEPLOYMENT_END_ISO",
  "environment": "$ENVIRONMENT",
  "deployment_type": "$DEPLOYMENT_TYPE",
  "version": "$VERSION",
  "strategy": "$STRATEGY",
  "status": "$STATUS",
  "namespace": "$NAMESPACE",
  "start_time": "$DEPLOYMENT_START_TIME",
  "end_time": "$DEPLOYMENT_END_ISO",
  "duration_seconds": $DURATION,
  "post_deployment_completed": true
}
EOF

success "Deployment status updated"

# Step 3: Generate deployment report
log "Generating deployment report..."

if [[ -f "scripts/generate-deployment-report.sh" ]]; then
    ./scripts/generate-deployment-report.sh \
        --deployment "parts-finder-api" \
        --namespace "$NAMESPACE" \
        --version "$VERSION" \
        --strategy "$STRATEGY" \
        --environment "$ENVIRONMENT" \
        --duration "$DURATION" \
        --status "$STATUS"
fi

# Step 4: Update deployment record in database
log "Updating deployment record..."

# Create final deployment record
cat > final-deployment-record.json <<EOF
{
  "id": "$DEPLOYMENT_ID",
  "timestamp": "$DEPLOYMENT_END_ISO",
  "commit": "$(git rev-parse HEAD 2>/dev/null || echo 'unknown')",
  "branch": "$(git rev-parse --abbrev-ref HEAD 2>/dev/null || echo 'unknown')",
  "version": "$VERSION",
  "environment": "$ENVIRONMENT",
  "strategy": "$STRATEGY",
  "status": "$STATUS",
  "duration_seconds": $DURATION,
  "deployment_type": "$DEPLOYMENT_TYPE",
  "namespace": "$NAMESPACE",
  "actor": "$(whoami)",
  "hostname": "$(hostname)",
  "monitoring_session": "$MONITORING_SESSION"
}
EOF

success "Final deployment record created"

# Step 5: Send Slack notification
log "Sending deployment completion notification..."

if [[ -n "$SLACK_WEBHOOK" ]] || [[ -n "${SLACK_WEBHOOK_URL:-}" ]]; then
    SLACK_WEBHOOK_URL="${SLACK_WEBHOOK_URL:-$SLACK_WEBHOOK}"
    
    # Determine notification color based on status
    case "$STATUS" in
        "success")
            NOTIFICATION_COLOR="good"
            NOTIFICATION_EMOJI="✅"
            ;;
        "failure")
            NOTIFICATION_COLOR="danger"
            NOTIFICATION_EMOJI="❌"
            ;;
        "rollback")
            NOTIFICATION_COLOR="warning"
            NOTIFICATION_EMOJI="🔄"
            ;;
        *)
            NOTIFICATION_COLOR="#36a64f"
            NOTIFICATION_EMOJI="📦"
            ;;
    esac
    
    # Prepare Slack payload
    SLACK_PAYLOAD=$(cat <<EOF
{
  "text": "$NOTIFICATION_EMOJI Deployment $STATUS",
  "channel": "#deployments",
  "username": "Deployment Bot",
  "icon_emoji": "$([ "$STATUS" = "success" ] && echo ":white_check_mark:" || echo ":warning:")",
  "attachments": [
    {
      "color": "$NOTIFICATION_COLOR",
      "fields": [
        {
          "title": "Environment",
          "value": "$ENVIRONMENT",
          "short": true
        },
        {
          "title": "Version",
          "value": "$VERSION",
          "short": true
        },
        {
          "title": "Strategy",
          "value": "$STRATEGY",
          "short": true
        },
        {
          "title": "Duration",
          "value": "${DURATION}s",
          "short": true
        },
        {
          "title": "Status",
          "value": "$STATUS",
          "short": true
        }
      ],
      "footer": "Parts Finder Deployment",
      "ts": $(date +%s)
    }
  ]
}
EOF
)
    
    # Send Slack notification
    if curl -s -X POST -H 'Content-type: application/json' \
        --data "$SLACK_PAYLOAD" \
        "$SLACK_WEBHOOK_URL" > /dev/null; then
        success "Slack notification sent"
    else
        warning "Failed to send Slack notification"
    fi
else
    warning "No Slack webhook configured, skipping notification"
fi

# Step 6: Update PagerDuty incident if created
log "Updating on-call incident..."

if [[ -f "deployment-incident-id.txt" ]]; then
    PD_INCIDENT_ID=$(cat deployment-incident-id.txt)
    
    if [[ -n "$PD_INCIDENT_ID" ]] && command -v pagerduty >/dev/null 2>&1; then
        PD_STATUS="$([ "$STATUS" = "success" ] && echo "resolved" || echo "triggered")"
        
        pagerduty incident update "$PD_INCIDENT_ID" --status "$PD_STATUS" \
            --body "Deployment $STATUS completed. Duration: ${DURATION}s" 2>/dev/null || true
        
        success "PagerDuty incident updated: $PD_INCIDENT_ID"
    fi
fi

# Step 7: Update documentation
log "Updating documentation..."

# Create deployment summary for documentation
cat > deployment-summary.md <<EOF
# Deployment Summary

**Deployment ID:** $DEPLOYMENT_ID  
**Timestamp:** $DEPLOYMENT_END_ISO  
**Environment:** $ENVIRONMENT  
**Version:** $VERSION  
**Strategy:** $STRATEGY  
**Status:** $STATUS  
**Duration:** ${DURATION}s  

## Deployment Details

- **Commit:** $(git rev-parse HEAD 2>/dev/null || echo 'unknown')
- **Branch:** $(git rev-parse --abbrev-ref HEAD 2>/dev/null || echo 'unknown')
- **Actor:** $(whoami)
- **Hostname:** $(hostname)

## Health Check Results

EOF

if [[ -f "post-deployment-validation.json" ]]; then
    cat post-deployment-validation.json >> deployment-summary.md
fi

echo "## Rollback Information" >> deployment-summary.md
echo "" >> deployment-summary.md

if [[ "$STATUS" == "rollback" ]]; then
    echo "- **Rollback Reason:** $(jq -r '.rollback_reason' final-deployment-record.json 2>/dev/null || echo 'Automatic rollback triggered')" >> deployment-summary.md
fi

echo "- **Rollback Script:** \`./scripts/rollback.sh\`" >> deployment-summary.md
echo "" >> deployment-summary.md

success "Deployment summary created: deployment-summary.md"

# Step 8: Archive deployment artifacts
log "Archiving deployment artifacts..."

ARTIFACTS_DIR="deployment-artifacts/$DEPLOYMENT_ID"
mkdir -p "$ARTIFACTS_DIR"

# Copy all relevant files
cp pre-deployment-record.json "$ARTIFACTS_DIR/" 2>/dev/null || true
cp post-deployment-update.json "$ARTIFACTS_DIR/" 2>/dev/null || true
cp final-deployment-record.json "$ARTIFACTS_DIR/" 2>/dev/null || true
cp deployment-summary.md "$ARTIFACTS_DIR/" 2>/dev/null || true
cp post-deployment-validation.json "$ARTIFACTS_DIR/" 2>/dev/null || true

# Create archive
tar -czf "deployment-artifacts-$DEPLOYMENT_ID.tar.gz" -C deployment-artifacts "$DEPLOYMENT_ID"
rm -rf "$ARTIFACTS_DIR"

success "Deployment artifacts archived"

# Step 9: Cleanup deployment lock
log "Cleaning up deployment lock..."

if [[ -f "$DEPLOYMENT_LOCK_FILE" ]]; then
    # Update lock file with completion status
    jq ". + {\"end_time\": \"$DEPLOYMENT_END_ISO\", \"status\": \"$STATUS\", \"duration_seconds\": $DURATION}" \
        "$DEPLOYMENT_LOCK_FILE" > "${DEPLOYMENT_LOCK_FILE}.completed"
    mv "${DEPLOYMENT_LOCK_FILE}.completed" "$DEPLOYMENT_LOCK_FILE"
    
    # Move to archive
    mv "$DEPLOYMENT_LOCK_FILE" "deployment-locks/$(basename "$DEPLOYMENT_LOCK_FILE")" 2>/dev/null || rm -f "$DEPLOYMENT_LOCK_FILE"
fi

# Step 10: Final validation
log "Running final validation..."

if [[ "$STATUS" == "success" ]]; then
    if [[ -f "scripts/health-check.sh" ]]; then
        if ./scripts/health-check.sh --namespace "$NAMESPACE" > /dev/null 2>&1; then
            success "Final health check passed"
        else
            warning "Final health check failed"
        fi
    fi
    
    if [[ -f "scripts/validate-deployment-post.sh" ]]; then
        if ./scripts/validate-deployment-post.sh --namespace "$NAMESPACE" > /dev/null 2>&1; then
            success "Post-deployment validation passed"
        else
            warning "Post-deployment validation failed"
        fi
    fi
fi

# Step 11: Notify stakeholders
log "Notifying stakeholders..."

# Create notification summary
NOTIFICATION_SUMMARY=$(cat <<EOF
Deployment $STATUS for Parts Finder Platform

Deployment ID: $DEPLOYMENT_ID
Environment: $ENVIRONMENT
Version: $VERSION
Strategy: $STRATEGY
Duration: ${DURATION}s

Status: $STATUS

Next steps:
EOF
)

if [[ "$STATUS" == "success" ]]; then
    NOTIFICATION_SUMMARY+="
✅ Monitor deployment for 30 minutes
✅ Verify all smoke tests pass
✅ Update team on successful deployment"
elif [[ "$STATUS" == "failure" ]]; then
    NOTIFICATION_SUMMARY+="
❌ Investigate deployment failure
❌ Check logs and metrics
❌ Consider rollback if critical"
elif [[ "$STATUS" == "rollback" ]]; then
    NOTIFICATION_SUMMARY+="
🔄 Verify rollback completed successfully
🔄 Investigate original issue
🔄 Plan next deployment attempt"
fi

echo "$NOTIFICATION_SUMMARY"

# Cleanup temporary files
log "Cleaning up temporary files..."

rm -f deployment-info.json 2>/dev/null || true
rm -f deployment-monitoring-session.txt 2>/dev/null || true
rm -f deployment-incident-id.txt 2>/dev/null || true

# Final summary
log "Post-deployment hook completed successfully"
echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "POST-DEPLOYMENT SUMMARY"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "Deployment ID: $DEPLOYMENT_ID"
echo "Status: $STATUS"
echo "Duration: ${DURATION}s"
echo "Environment: $ENVIRONMENT"
echo "Version: $VERSION"
echo "Strategy: $STRATEGY"
echo "End Time: $DEPLOYMENT_END_ISO"
echo "Artifacts: deployment-artifacts-$DEPLOYMENT_ID.tar.gz"
echo ""
if [[ "$STATUS" == "success" ]]; then
    echo "✅ Deployment completed successfully!"
else
    echo "❌ Deployment $STATUS - review logs and take appropriate action"
fi
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

success "Post-deployment hook completed"