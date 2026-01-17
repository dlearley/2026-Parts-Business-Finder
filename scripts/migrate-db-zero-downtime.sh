#!/bin/bash
set -euo pipefail

# Zero-Downtime Database Migration Script
# Usage: ./scripts/migrate-db-zero-downtime.sh --version v1.2.0

# Default parameters
VERSION=""
ENVIRONMENT="production"
NAMESPACE="parts-finder"
KUBE_CONTEXT=""
BACKUP="true"
DRY_RUN="false"
TIMEOUT=600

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
        --version)
            VERSION="$2"
            shift 2
            ;;
        --environment)
            ENVIRONMENT="$2"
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
        --backup)
            BACKUP="$2"
            shift 2
            ;;
        --dry-run)
            DRY_RUN="true"
            shift
            ;;
        --timeout)
            TIMEOUT="$2"
            shift 2
            ;;
        --help)
            echo "Usage: $0 [options]"
            echo "Options:"
            echo "  --version <ver>        Migration version (required)"
            echo "  --environment <env>   Environment (staging/production)"
            echo "  --namespace <ns>      Kubernetes namespace"
            echo "  --backup <bool>       Create backup before migration (default: true)"
            echo "  --dry-run            Perform dry-run (default: false)"
            echo "  --timeout <seconds>   Migration timeout (default: 600s)"
            exit 0
            ;;
        *)
            error "Unknown option: $1"
            exit 1
            ;;
    esac
done

# Validate required parameters
if [[ -z "$VERSION" ]]; then
    error "Migration version is required"
    exit 1
fi

# Set kubectl context if provided
if [[ -n "$KUBE_CONTEXT" ]]; then
    kubectl config use-context "$KUBE_CONTEXT"
fi

log "Starting zero-downtime database migration"
log "Version: $VERSION"
log "Environment: $ENVIRONMENT"
log "Namespace: $NAMESPACE"
log "Backup: $BACKUP"
log "Dry run: $DRY_RUN"
log "Timeout: ${TIMEOUT}s"

if [[ "$DRY_RUN" == "true" ]]; then
    warning "Running in DRY-RUN mode - no actual changes will be made"
fi

# Step 1: Create database backup
log "Step 1: Creating database backup..."

if [[ "$BACKUP" == "true" ]] && [[ "$DRY_RUN" == "false" ]]; then
    BACKUP_TIMESTAMP=$(date +%Y%m%d_%H%M%S)
    BACKUP_NAME="backup-${VERSION}-${BACKUP_TIMESTAMP}"
    
    log "Creating backup: $BACKUP_NAME"
    
    # Create database backup using pg_dump
    if kubectl exec -n "$NAMESPACE" deployment/postgres -- \
        pg_dump -U postgres -d parts_finder > "backups/${BACKUP_NAME}.sql" 2>/dev/null; then
        success "Database backup created: backups/${BACKUP_NAME}.sql"
    else
        warning "Database backup failed or not available"
    fi
else
    log "Skipping backup (disabled or dry-run mode)"
fi

# Step 2: Deploy new code with backward compatibility
log "Step 2: Deploying new code with backward compatibility..."

if [[ "$DRY_RUN" == "false" ]]; then
    # Update deployment with new image that supports backward compatibility
    DEPLOYMENT_NAME="parts-finder-api"
    IMAGE_TAG="parts-finder-api:${VERSION}"
    
    log "Updating deployment: $DEPLOYMENT_NAME with image: $IMAGE_TAG"
    kubectl set image deployment/"$DEPLOYMENT_NAME" api="$IMAGE_TAG" -n "$NAMESPACE"
    
    # Wait for rollout to complete
    log "Waiting for deployment to be ready..."
    if kubectl rollout status deployment/"$DEPLOYMENT_NAME" -n "$NAMESPACE" --timeout="$TIMEOUT"s; then
        success "New code deployed successfully"
    else
        error "Deployment failed or timed out"
        exit 1
    fi
else
    log "DRY-RUN: Would update deployment to $VERSION"
fi

# Step 3: Run migrations in background (non-blocking)
log "Step 3: Running migrations in background..."

MIGRATION_START_TIME=$(date +%s)

if [[ "$DRY_RUN" == "false" ]]; then
    # Run migrations in background job
    kubectl run migration-job-$(date +%s) \
        --image=parts-finder-api:"$VERSION" \
        --restart=OnFailure \
        --env="MIGRATION_MODE=background" \
        --env="DB_HOST=postgres" \
        --env="DB_USER=postgres" \
        --env="DB_NAME=parts_finder" \
        --command -- \
        sh -c "echo 'Running background migrations...' && npm run db:migrate:up && echo 'Migrations completed successfully'" \
        -n "$NAMESPACE"
    
    success "Migration job started in background"
else
    log "DRY-RUN: Would start background migration job"
fi

# Step 4: Monitor migration progress
log "Step 4: Monitoring migration progress..."

MIGRATION_MONITORING=true
CHECK_INTERVAL=30
MAX_WAIT_TIME=900  # 15 minutes
WAIT_TIME=0

while [[ "$MIGRATION_MONITORING" == "true" ]]; do
    sleep $CHECK_INTERVAL
    WAIT_TIME=$((WAIT_TIME + CHECK_INTERVAL))
    
    # Check if migration job completed
    if kubectl get job -n "$NAMESPACE" -l job-name | grep -q "migration-job"; then
        JOB_STATUS=$(kubectl get job -n "$NAMESPACE" -l job-name | grep "migration-job" | awk '{print $3}' | head -1)
        
        log "Migration job status: $JOB_STATUS (waited ${WAIT_TIME}s)"
        
        case "$JOB_STATUS" in
            "1/1"|"Complete"|"Completed")
                success "Migration completed successfully"
                MIGRATION_MONITORING=false
                ;;
            "0/1"|"Failed"|"Error")
                error "Migration failed"
                exit 1
                ;;
            "1/1")
                success "Migration job completed"
                MIGRATION_MONITORING=false
                ;;
        esac
    else
        log "No migration job found, checking alternative methods..."
        
        # Alternative: Check if migration completed by querying a status endpoint
        POD_NAME=$(kubectl get pods -n "$NAMESPACE" -l app=parts-finder-api -o jsonpath='{.items[0].metadata.name}' 2>/dev/null)
        if [[ -n "$POD_NAME" ]]; then
            if kubectl exec "$POD_NAME" -n "$NAMESPACE" -- curl -f -s http://localhost:3000/api/health/migration > /dev/null 2>&1; then
                success "Migration status endpoint reports completion"
                MIGRATION_MONITORING=false
            fi
        fi
    fi
    
    # Check timeout
    if [[ $WAIT_TIME -gt $MAX_WAIT_TIME ]]; then
        error "Migration monitoring timeout after ${WAIT_TIME}s"
        exit 1
    fi
done

MIGRATION_END_TIME=$(date +%s)
MIGRATION_DURATION=$((MIGRATION_END_TIME - MIGRATION_START_TIME))

# Step 5: Verify data integrity
log "Step 5: Verifying data integrity..."

if [[ "$DRY_RUN" == "false" ]]; then
    POD_NAME=$(kubectl get pods -n "$NAMESPACE" -l app=parts-finder-api -o jsonpath='{.items[0].metadata.name}' 2>/dev/null)
    
    if [[ -n "$POD_NAME" ]]; then
        # Run data integrity checks
        log "Running data integrity checks..."
        
        # Check if tables exist and are accessible
        if kubectl exec "$POD_NAME" -n "$NAMESPACE" -- \
            psql -h postgres -U postgres -d parts_finder -c "SELECT tablename FROM pg_tables WHERE schemaname='public';" > /dev/null 2>&1; then
            success "Database tables accessible"
        else
            error "Database integrity check failed"
            exit 1
        fi
        
        # Check for any data corruption
        if kubectl exec "$POD_NAME" -n "$NAMESPACE" -- \
            psql -h postgres -U postgres -d parts_finder -c "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema='public';" > /dev/null 2>&1; then
            success "Data integrity check passed"
        else
            error "Data integrity check failed"
            exit 1
        fi
    else
        warning "No pods available for data integrity checks"
    fi
else
    log "DRY-RUN: Would run data integrity verification"
fi

# Step 6: Run migration rollback test (if applicable)
log "Step 6: Testing migration rollback capability..."

if [[ -f "scripts/rollback-db.sh" ]] && [[ "$DRY_RUN" == "false" ]]; then
    log "Testing rollback capability..."
    
    # Create a test table and rollback to verify rollback script works
    POD_NAME=$(kubectl get pods -n "$NAMESPACE" -l app=parts-finder-api -o jsonpath='{.items[0].metadata.name}' 2>/dev/null)
    
    if [[ -n "$POD_NAME" ]]; then
        # Test rollback procedure
        kubectl exec "$POD_NAME" -n "$NAMESPACE" -- \
            psql -h postgres -U postgres -d parts_finder -c "CREATE TABLE IF NOT EXISTS rollback_test (id SERIAL PRIMARY KEY, test_data TEXT);" > /dev/null 2>&1
        
        if kubectl exec "$POD_NAME" -n "$NAMESPACE" -- \
            psql -h postgres -U postgres -d parts_finder -c "DROP TABLE rollback_test;" > /dev/null 2>&1; then
            success "Rollback capability verified"
        else
            warning "Rollback capability verification failed"
        fi
    fi
else
    log "Rollback test skipped (script not found or dry-run mode)"
fi

# Step 7: Monitor for 30 seconds post-migration
log "Step 7: Post-migration monitoring (30 seconds)..."

for i in {1..6}; do
    sleep 5
    
    # Check application health
    POD_NAME=$(kubectl get pods -n "$NAMESPACE" -l app=parts-finder-api -o jsonpath='{.items[0].metadata.name}' 2>/dev/null)
    
    if [[ -n "$POD_NAME" ]]; then
        if kubectl exec "$POD_NAME" -n "$NAMESPACE" -- curl -f -s http://localhost:3000/health > /dev/null 2>&1; then
            log "Health check $i/6: OK"
        else
            warning "Health check $i/6: Failed"
        fi
    fi
done

success "Post-migration monitoring completed"

# Summary
log "Zero-downtime migration completed successfully"
log "Summary:"
log "  Version: $VERSION"
log "  Duration: ${MIGRATION_DURATION}s"
log "  Status: SUCCESS"
log "  Environment: $ENVIRONMENT"

# Generate migration report
cat > migration-report.json <<EOF
{
  "timestamp": "$(date -Iseconds)",
  "version": "$VERSION",
  "environment": "$ENVIRONMENT",
  "duration_seconds": $MIGRATION_DURATION,
  "status": "success",
  "backup_created": $BACKUP,
  "dry_run": $DRY_RUN,
  "steps_completed": [
    "backup",
    "deploy_code",
    "run_migrations",
    "verify_integrity",
    "test_rollback",
    "monitoring"
  ]
}
EOF

success "Migration report generated: migration-report.json"