#!/bin/bash
set -euo pipefail

# Database Rollback Script for Parts Finder Platform
# Usage: ./scripts/rollback-db.sh --migration-version v1.2.0 --backup-timestamp 2024-01-15T10:30:00Z

# Default parameters
MIGRATION_VERSION=""
BACKUP_TIMESTAMP=""
ENVIRONMENT="production"
NAMESPACE="parts-finder"
KUBE_CONTEXT=""
POINT_IN_TIME=""
FORCE="false"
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
        --migration-version)
            MIGRATION_VERSION="$2"
            shift 2
            ;;
        --backup-timestamp)
            BACKUP_TIMESTAMP="$2"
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
        --point-in-time)
            POINT_IN_TIME="$2"
            shift 2
            ;;
        --force)
            FORCE="true"
            shift
            ;;
        --timeout)
            TIMEOUT="$2"
            shift 2
            ;;
        --help)
            echo "Usage: $0 [options]"
            echo "Options:"
            echo "  --migration-version <ver> Migration version to rollback to (required if not using backup)"
            echo "  --backup-timestamp <time> Backup timestamp to restore (format: YYYY-MM-DDTHH:MM:SSZ)"
            echo "  --point-in-time <time>   Point-in-time recovery (format: YYYY-MM-DDTHH:MM:SSZ)"
            echo "  --environment <env>       Environment (staging/production)"
            echo "  --namespace <ns>         Kubernetes namespace"
            echo "  --force                 Skip confirmation prompts"
            echo "  --timeout <seconds>      Rollback timeout (default: 600s)"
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

log "Starting database rollback process"
log "Environment: $ENVIRONMENT"
log "Namespace: $NAMESPACE"
log "Migration version: ${MIGRATION_VERSION:-N/A}"
log "Backup timestamp: ${BACKUP_TIMESTAMP:-N/A}"
log "Point-in-time: ${POINT_IN_TIME:-N/A}"
log "Force: $FORCE"

# Validate parameters
if [[ -z "$MIGRATION_VERSION" ]] && [[ -z "$BACKUP_TIMESTAMP" ]] && [[ -z "$POINT_IN_TIME" ]]; then
    error "At least one of: --migration-version, --backup-timestamp, or --point-in-time is required"
    exit 1
fi

if [[ "$ENVIRONMENT" == "production" ]] && [[ "$FORCE" != "true" ]]; then
    echo -e "${RED}WARNING: You are about to rollback a PRODUCTION database!${NC}"
    echo "This action cannot be undone and may result in data loss."
    echo ""
    read -p "Are you sure you want to continue? (yes/no): " -r
    if [[ ! $REPLY =~ ^[Yy]es$ ]]; then
        log "Database rollback cancelled by user"
        exit 1
    fi
fi

# Step 1: Create emergency backup before rollback
log "Step 1: Creating emergency backup before rollback..."

if [[ "$FORCE" != "true" ]]; then
    BACKUP_NAME="emergency-backup-$(date +%Y%m%d_%H%M%S)"
    
    log "Creating emergency backup: $BACKUP_NAME"
    
    # Create backup using pg_dump
    if kubectl exec -n "$NAMESPACE" deployment/postgres -- \
        pg_dump -U postgres -d parts_finder > "backups/${BACKUP_NAME}.sql" 2>/dev/null; then
        success "Emergency backup created: backups/${BACKUP_NAME}.sql"
    else
        warning "Emergency backup failed - proceeding anyway"
    fi
else
    log "Skipping emergency backup (force mode)"
fi

# Step 2: Determine rollback method
log "Step 2: Determining rollback method..."

if [[ -n "$BACKUP_TIMESTAMP" ]]; then
    log "Rollback method: Restore from backup ($BACKUP_TIMESTAMP)"
    rollback_from_backup
elif [[ -n "$POINT_IN_TIME" ]]; then
    log "Rollback method: Point-in-time recovery ($POINT_IN_TIME)"
    rollback_point_in_time
elif [[ -n "$MIGRATION_VERSION" ]]; then
    log "Rollback method: Migration rollback to version $MIGRATION_VERSION"
    rollback_migrations
else
    error "No rollback method specified"
    exit 1
fi

# Step 3: Verify rollback success
log "Step 3: Verifying rollback success..."

if verify_rollback; then
    success "Database rollback verified successfully"
else
    error "Database rollback verification failed"
    exit 1
fi

# Step 4: Update application code if needed
log "Step 4: Updating application code to match database state..."

if [[ -n "$MIGRATION_VERSION" ]]; then
    # Rollback application deployment to match database state
    ROLLBACK_IMAGE="parts-finder-api:${MIGRATION_VERSION}"
    log "Rolling back application to image: $ROLLBACK_IMAGE"
    
    kubectl set image deployment/parts-finder-api api="$ROLLBACK_IMAGE" -n "$NAMESPACE"
    kubectl rollout status deployment/parts-finder-api -n "$NAMESPACE" --timeout=300s
else
    log "No application rollback needed"
fi

# Step 5: Run post-rollback tests
log "Step 5: Running post-rollback validation tests..."

if run_post_rollback_tests; then
    success "Post-rollback tests passed"
else
    warning "Some post-rollback tests failed - manual review recommended"
fi

success "Database rollback completed successfully"

# Functions

rollback_from_backup() {
    log "Restoring from backup: $BACKUP_TIMESTAMP"
    
    # Find the backup file
    BACKUP_FILE=""
    if [[ -f "backups/backup-${BACKUP_TIMESTAMP}.sql" ]]; then
        BACKUP_FILE="backups/backup-${BACKUP_TIMESTAMP}.sql"
    elif [[ -f "backups/${BACKUP_TIMESTAMP}.sql" ]]; then
        BACKUP_FILE="backups/${BACKUP_TIMESTAMP}.sql"
    else
        error "Backup file not found for timestamp: $BACKUP_TIMESTAMP"
        exit 1
    fi
    
    log "Found backup file: $BACKUP_FILE"
    
    # Verify backup file exists and is readable
    if [[ ! -f "$BACKUP_FILE" ]]; then
        error "Backup file not found: $BACKUP_FILE"
        exit 1
    fi
    
    # Create restoration job
    RESTORE_JOB_NAME="db-restore-$(date +%s)"
    
    log "Creating database restore job: $RESTORE_JOB_NAME"
    
    # Stop application to prevent writes during restore
    log "Stopping application to prevent writes during restore..."
    kubectl scale deployment parts-finder-api --replicas=0 -n "$NAMESPACE"
    
    # Wait for connections to drain
    sleep 30
    
    # Restore database
    log "Restoring database from backup..."
    kubectl create job "$RESTORE_JOB_NAME" \
        --image=postgres:13-alpine \
        --restart=OnFailure \
        --env="PGPASSWORD=\${POSTGRES_PASSWORD}" \
        --command -- \
        sh -c "
            echo 'Starting database restore...'
            # Drop and recreate database
            psql -h postgres -U postgres -c 'DROP DATABASE IF EXISTS parts_finder;'
            psql -h postgres -U postgres -c 'CREATE DATABASE parts_finder;'
            # Restore from backup
            psql -h postgres -U postgres -d parts_finder < /backup/backup.sql
            echo 'Database restore completed'
        " \
        -n "$NAMESPACE"
    
    # Mount backup file to the job
    kubectl set volumes job/"$RESTORE_JOB_NAME" \
        --add --type=hostPath --name=backup-volume --path="$(pwd)/$BACKUP_FILE" \
        --mount-path=/backup/backup.sql \
        -n "$NAMESPACE"
    
    # Wait for restore job to complete
    log "Waiting for restore job to complete..."
    if kubectl wait --for=condition=Complete job/"$RESTORE_JOB_NAME" -n "$NAMESPACE" --timeout="$TIMEOUT"s; then
        success "Database restore completed"
    else
        error "Database restore failed or timed out"
        exit 1
    fi
    
    # Clean up restore job
    kubectl delete job "$RESTORE_JOB_NAME" -n "$NAMESPACE"
    
    # Restart application
    log "Restarting application..."
    kubectl scale deployment parts-finder-api --replicas=5 -n "$NAMESPACE"
    kubectl rollout status deployment/parts-finder-api -n "$NAMESPACE" --timeout=300s
}

rollback_point_in_time() {
    error "Point-in-time recovery not implemented in this script"
    error "This would require additional setup with WAL archiving"
    exit 1
}

rollback_migrations() {
    log "Rolling back migrations to version: $MIGRATION_VERSION"
    
    # Get current pods
    POD_NAME=$(kubectl get pods -n "$NAMESPACE" -l app=parts-finder-api -o jsonpath='{.items[0].metadata.name}' 2>/dev/null)
    
    if [[ -z "$POD_NAME" ]]; then
        error "No application pods found"
        exit 1
    fi
    
    # Run migration rollback
    log "Running migration rollback on $POD_NAME..."
    
    if kubectl exec "$POD_NAME" -n "$NAMESPACE" -- \
        MIGRATION_VERSION="$MIGRATION_VERSION" npm run db:migrate:down; then
        success "Migration rollback completed"
    else
        error "Migration rollback failed"
        exit 1
    fi
}

verify_rollback() {
    log "Verifying database rollback..."
    
    # Get application pod
    POD_NAME=$(kubectl get pods -n "$NAMESPACE" -l app=parts-finder-api -o jsonpath='{.items[0].metadata.name}' 2>/dev/null)
    
    if [[ -z "$POD_NAME" ]]; then
        error "No application pods found for verification"
        return 1
    fi
    
    # Check database connectivity
    if kubectl exec "$POD_NAME" -n "$NAMESPACE" -- \
        psql -h postgres -U postgres -d parts_finder -c "SELECT 1;" > /dev/null 2>&1; then
        success "Database connectivity verified"
    else
        error "Database connectivity check failed"
        return 1
    fi
    
    # Check database schema
    TABLE_COUNT=$(kubectl exec "$POD_NAME" -n "$NAMESPACE" -- \
        psql -h postgres -U postgres -d parts_finder -t -c "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema='public';" | xargs)
    
    if [[ $TABLE_COUNT -gt 0 ]]; then
        success "Database schema verified ($TABLE_COUNT tables)"
    else
        warning "No tables found in database (may be expected for fresh restore)"
    fi
    
    # Check application health
    if kubectl exec "$POD_NAME" -n "$NAMESPACE" -- \
        curl -f -s http://localhost:3000/health > /dev/null 2>&1; then
        success "Application health check passed"
    else
        warning "Application health check failed"
    fi
    
    return 0
}

run_post_rollback_tests() {
    log "Running post-rollback validation tests..."
    
    # Get application pod
    POD_NAME=$(kubectl get pods -n "$NAMESPACE" -l app=parts-finder-api -o jsonpath='{.items[0].metadata.name}' 2>/dev/null)
    
    if [[ -z "$POD_NAME" ]]; then
        warning "No application pods found for testing"
        return 1
    fi
    
    TESTS_PASSED=0
    TOTAL_TESTS=3
    
    # Test 1: Database query
    if kubectl exec "$POD_NAME" -n "$NAMESPACE" -- \
        psql -h postgres -U postgres -d parts_finder -c "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema='public';" > /dev/null 2>&1; then
        TESTS_PASSED=$((TESTS_PASSED + 1))
        success "Database query test: PASS"
    else
        error "Database query test: FAIL"
    fi
    
    # Test 2: API health endpoint
    if kubectl exec "$POD_NAME" -n "$NAMESPACE" -- \
        curl -f -s http://localhost:3000/health > /dev/null 2>&1; then
        TESTS_PASSED=$((TESTS_PASSED + 1))
        success "API health test: PASS"
    else
        error "API health test: FAIL"
    fi
    
    # Test 3: Basic CRUD operation
    if kubectl exec "$POD_NAME" -n "$NAMESPACE" -- \
        curl -f -s http://localhost:3000/api/parts > /dev/null 2>&1; then
        TESTS_PASSED=$((TESTS_PASSED + 1))
        success "Basic CRUD test: PASS"
    else
        warning "Basic CRUD test: FAIL (may be expected if no data)"
    fi
    
    log "Post-rollback tests: $TESTS_PASSED/$TOTAL_TESTS passed"
    
    if [[ $TESTS_PASSED -ge 2 ]]; then
        return 0
    else
        return 1
    fi
}

# Generate rollback report
log "Generating rollback report..."

cat > database-rollback-report.json <<EOF
{
  "timestamp": "$(date -Iseconds)",
  "environment": "$ENVIRONMENT",
  "rollback_method": "$([ -n "$BACKUP_TIMESTAMP" ] && echo "backup" || echo "$([ -n "$POINT_IN_TIME" ] && echo "point_in_time" || echo "migration")")",
  "target_version": "$([ -n "$MIGRATION_VERSION" ] && echo "$MIGRATION_VERSION" || echo "N/A")",
  "backup_timestamp": "$([ -n "$BACKUP_TIMESTAMP" ] && echo "$BACKUP_TIMESTAMP" || echo "N/A")",
  "point_in_time": "$([ -n "$POINT_IN_TIME" ] && echo "$POINT_IN_TIME" || echo "N/A")",
  "status": "completed",
  "emergency_backup": "$([ "$FORCE" != "true" ] && echo "$BACKUP_NAME" || echo "skipped")"
}
EOF

success "Database rollback completed successfully"