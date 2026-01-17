#!/bin/bash
set -euo pipefail

# Pre-Deployment Hook Script
# This script runs before deployment starts to prepare and notify

# Default parameters
ENVIRONMENT="production"
DEPLOYMENT_TYPE="staging"
VERSION=""
STRATEGY="blue-green"
KUBE_CONTEXT=""
NAMESPACE="parts-finder"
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
        --namespace)
            NAMESPACE="$2"
            shift 2
            ;;
        --kube-context)
            KUBE_CONTEXT="$2"
            shift 2
            ;;
        --help)
            echo "Usage: $0 [options]"
            echo "Options:"
            echo "  --environment <env>      Environment (staging/production)"
            echo "  --deployment-type <type> Type of deployment (staging/production/rollback)"
            echo "  --version <version>      Version being deployed"
            echo "  --strategy <strategy>   Deployment strategy"
            echo "  --namespace <ns>        Kubernetes namespace"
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

log "Starting pre-deployment hook"
log "Environment: $ENVIRONMENT"
log "Deployment type: $DEPLOYMENT_TYPE"
log "Version: ${VERSION:-latest}"
log "Strategy: $STRATEGY"
log "Namespace: $NAMESPACE"

# Step 1: Record deployment start time
DEPLOYMENT_START_TIME=$(date +%s)
DEPLOYMENT_START_ISO=$(date -Iseconds)

log "Recording deployment start time: $DEPLOYMENT_START_ISO"

# Step 2: Create deployment record in database (if applicable)
log "Creating deployment record..."

cat > pre-deployment-record.json <<EOF
{
  "deployment_id": "deploy-$(date +%Y%m%d-%H%M%S)",
  "timestamp": "$DEPLOYMENT_START_ISO",
  "environment": "$ENVIRONMENT",
  "deployment_type": "$DEPLOYMENT_TYPE",
  "version": "$VERSION",
  "strategy": "$STRATEGY",
  "namespace": "$NAMESPACE",
  "status": "started",
  "pre_deployment_completed": true
}
EOF

success "Deployment record created"

# Step 3: Create incident in on-call system (optional)
log "Creating incident in on-call system..."

if command -v pagerduty >/dev/null 2>&1; then
    PD_INCIDENT_ID=$(pagerduty incident create \
        --title "Deployment started: $VERSION" \
        --service "parts-finder-platform" \
        --urgency "high" \
        --body "Starting deployment of version $VERSION using $STRATEGY strategy" \
        --contexts '[{"type": "link", "href": "'$(git remote get-url origin 2>/dev/null || echo '')"/commit/'$(git rev-parse HEAD 2>/dev/null || echo 'unknown')'", "text": "Commit"}]' \
        2>/dev/null | jq -r '.incident.id' || echo "")
    
    if [[ -n "$PD_INCIDENT_ID" ]]; then
        log "Incident created: $PD_INCIDENT_ID"
        echo "$PD_INCIDENT_ID" > deployment-incident-id.txt
    fi
fi

# Step 4: Send Slack notification
log "Sending deployment start notification..."

if [[ -n "$SLACK_WEBHOOK" ]] || [[ -n "${SLACK_WEBHOOK_URL:-}" ]]; then
    SLACK_WEBHOOK_URL="${SLACK_WEBHOOK_URL:-$SLACK_WEBHOOK}"
    
    # Prepare Slack payload
    SLACK_PAYLOAD=$(cat <<EOF
{
  "text": "🚀 Starting deployment",
  "channel": "#deployments",
  "username": "Deployment Bot",
  "icon_emoji": ":rocket:",
  "attachments": [
    {
      "color": "warning",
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
          "title": "Type",
          "value": "$DEPLOYMENT_TYPE",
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

# Step 5: Notify team members watching deployment
log "Notifying team members..."

# Add team notification logic here (email, PagerDuty, etc.)
# For now, just log that it would happen
log "Would notify: @devops-team, @oncall-engineer"

# Step 6: Create deployment monitoring session
log "Setting up deployment monitoring..."

# Create a monitoring session identifier
MONITORING_SESSION="deploy-$(date +%Y%m%d-%H%M%S)-$$"
echo "$MONITORING_SESSION" > deployment-monitoring-session.txt

# Set up monitoring commands that could be useful during deployment
cat > deployment-monitor-commands.txt <<EOF
# Deployment Monitoring Commands
# Use these commands to monitor the deployment process

# Watch pod status
watch -n 5 'kubectl get pods -n $NAMESPACE -l app=parts-finder-api'

# Watch deployment status
watch -n 10 'kubectl rollout status deployment/parts-finder-api -n $NAMESPACE'

# Watch service endpoints
watch -n 10 'kubectl get endpoints parts-finder-api-service -n $NAMESPACE'

# Monitor logs
kubectl logs -f -n $NAMESPACE -l app=parts-finder-api --tail=100

# Check metrics (if Prometheus is available)
# kubectl port-forward svc/prometheus 9090:9090 -n monitoring
# Then visit: http://localhost:9090

# Check alerts (if AlertManager is available)
# kubectl port-forward svc/alertmanager 9093:9093 -n monitoring
# Then visit: http://localhost:9093

# Run health check
./scripts/health-check.sh --namespace $NAMESPACE

# Monitor deployment duration
echo "Deployment started at: $DEPLOYMENT_START_ISO"
EOF

success "Deployment monitoring setup completed"

# Step 7: Validate pre-deployment requirements
log "Validating pre-deployment requirements..."

REQUIREMENTS_MET=true

# Check if kubectl is available
if ! command -v kubectl >/dev/null 2>&1; then
    error "kubectl not found - cannot proceed with deployment"
    REQUIREMENTS_MET=false
fi

# Check cluster connectivity
if ! kubectl cluster-info > /dev/null 2>&1; then
    error "Cannot connect to Kubernetes cluster"
    REQUIREMENTS_MET=false
fi

# Check namespace exists
if ! kubectl get namespace "$NAMESPACE" > /dev/null 2>&1; then
    error "Namespace $NAMESPACE does not exist"
    REQUIREMENTS_MET=false
fi

# Check if deployment scripts exist
REQUIRED_SCRIPTS=("deploy-blue-green.sh" "deploy-canary.sh" "rollback.sh")
for script in "${REQUIRED_SCRIPTS[@]}"; do
    if [[ ! -f "scripts/$script" ]]; then
        error "Required script not found: scripts/$script"
        REQUIREMENTS_MET=false
    fi
done

if [[ "$REQUIREMENTS_MET" == "true" ]]; then
    success "All pre-deployment requirements met"
else
    error "Some pre-deployment requirements not met - review errors above"
    exit 1
fi

# Step 8: Check current system health
log "Checking current system health..."

if [[ -f "scripts/health-check.sh" ]]; then
    if ./scripts/health-check.sh --namespace "$NAMESPACE"; then
        success "System health check passed"
    else
        warning "System health check failed - proceeding with deployment anyway"
    fi
else
    warning "Health check script not found - skipping health validation"
fi

# Step 9: Create deployment lock file
log "Creating deployment lock..."

DEPLOYMENT_LOCK_FILE="deployment-lock-${NAMESPACE}.lock"
cat > "$DEPLOYMENT_LOCK_FILE" <<EOF
{
  "deployment_id": "$(cat deployment-record.json | jq -r '.deployment_id')",
  "start_time": "$DEPLOYMENT_START_ISO",
  "namespace": "$NAMESPACE",
  "environment": "$ENVIRONMENT",
  "version": "$VERSION",
  "strategy": "$STRATEGY",
  "status": "in_progress",
  "lock_owner": "$(whoami)",
  "pid": $$,
  "hostname": "$(hostname)"
}
EOF

success "Deployment lock created: $DEPLOYMENT_LOCK_FILE"

# Step 10: Final pre-deployment summary
log "Pre-deployment hook completed successfully"
echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "PRE-DEPLOYMENT SUMMARY"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "Deployment ID: $(cat deployment-record.json | jq -r '.deployment_id')"
echo "Environment: $ENVIRONMENT"
echo "Version: $VERSION"
echo "Strategy: $STRATEGY"
echo "Namespace: $NAMESPACE"
echo "Start Time: $DEPLOYMENT_START_ISO"
echo "Monitoring Session: $MONITORING_SESSION"
echo "Lock File: $DEPLOYMENT_LOCK_FILE"
echo ""
echo "Ready to proceed with deployment."
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

# Generate deployment info file for post-deployment hook
cat > deployment-info.json <<EOF
{
  "pre_deployment_completed": true,
  "deployment_id": "$(cat deployment-record.json | jq -r '.deployment_id')",
  "start_time": "$DEPLOYMENT_START_ISO",
  "monitoring_session": "$MONITORING_SESSION",
  "lock_file": "$DEPLOYMENT_LOCK_FILE"
}
EOF

success "Pre-deployment hook completed successfully"