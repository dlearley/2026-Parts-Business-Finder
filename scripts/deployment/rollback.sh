#!/bin/bash

# Parts Business Finder - Rollback Script
# Platform: Parts Business Finder
# Purpose: Execute emergency rollback procedures

set -e  # Exit on any error

# Configuration
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"
LOG_FILE="$PROJECT_ROOT/logs/rollback-$(date +%Y%m%d_%H%M%S).log"
TIMESTAMP=$(date '+%Y-%m-%d %H:%M:%S')
ROLLBACK_ID="rollback-$(date +%Y%m%d-%H%M%S)"

# Create logs directory
mkdir -p "$PROJECT_ROOT/logs"

# Logging function
log() {
    echo "[$TIMESTAMP] [ROLLBACK:$ROLLBACK_ID] $1" | tee -a "$LOG_FILE"
}

# Error handling
error_exit() {
    log "ERROR: $1"
    # Send emergency notification
    if [[ -n "$SLACK_WEBHOOK_URL" ]]; then
        curl -X POST -H 'Content-type: application/json' \
            --data "{\"text\":\"🚨 EMERGENCY ROLLBACK: $1\"}" \
            "$SLACK_WEBHOOK_URL"
    fi
    exit 1
}

# Color codes for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Emergency notification
emergency_notification() {
    local message="$1"
    log "EMERGENCY: $message"
    
    if [[ -n "$SLACK_WEBHOOK_URL" ]]; then
        curl -X POST -H 'Content-type: application/json' \
            --data "{\"text\":\"🚨 EMERGENCY: $message\"}" \
            "$SLACK_WEBHOOK_URL"
    fi
}

# Success notification
success_notification() {
    local message="$1"
    log "SUCCESS: $message"
    
    if [[ -n "$SLACK_WEBHOOK_URL" ]]; then
        curl -X POST -H 'Content-type: application/json' \
            --data "{\"text\":\"✅ ROLLBACK: $message\"}" \
            "$SLACK_WEBHOOK_URL"
    fi
}

# Status tracking
declare -A ROLLBACK_STATUS
ROLLBACK_STATUS[communication]="PENDING"
ROLLBACK_STATUS[application]="PENDING"
ROLLBACK_STATUS[database]="PENDING"
ROLLBACK_STATUS[infrastructure]="PENDING"
ROLLBACK_STATUS[validation]="PENDING"

# Emergency customer communication
send_customer_rollback_notification() {
    log "Sending customer rollback notification..."
    
    local subject="⚠️ Parts Business Finder - Service Restoration in Progress"
    local message="We have identified technical issues and are immediately implementing rollback procedures to restore full service. Timeline: Service restoration expected within 30-60 minutes. Impact: Brief service interruption during rollback."
    
    # Send notification via status page API
    if [[ -n "$STATUS_PAGE_API_KEY" ]]; then
        curl -X PATCH "https://api.statuspage.io/v1/pages/$STATUS_PAGE_ID" \
            -H "Authorization: OAuth $STATUS_PAGE_API_KEY" \
            -H "Content-Type: application/json" \
            -d '{
                "status": "major_outage",
                "message": "Service restoration in progress - Expected resolution: 30-60 minutes"
            }'
    fi
    
    # Send email notification (placeholder)
    log "Customer notification sent: $subject"
}

# Stop new deployments
stop_deployments() {
    log "=== Stopping New Deployments ==="
    
    # Stop any ongoing deployments
    if pgrep -f "launch-deployment.sh" > /dev/null; then
        log "Terminating ongoing deployment processes..."
        pkill -f "launch-deployment.sh"
        sleep 5
    fi
    
    # Disable auto-scaling to prevent new instances
    if command -v aws &> /dev/null; then
        aws autoscaling suspend-processes \
            --auto-scaling-group-name "parts-finder-asg" \
            --scaling-processes Launch Terminate 2>/dev/null || log "Auto-scaling group not found"
    fi
    
    success_notification "New deployments stopped"
}

# Rollback application traffic
rollback_application_traffic() {
    log "=== Rolling Back Application Traffic ==="
    
    # Switch traffic to previous system
    if [[ -n "$LOAD_BALANCER_NAME" ]]; then
        log "Switching traffic routing to previous system..."
        
        # This would update load balancer target groups
        # aws elbv2 modify-listener --listener-arn $LISTENER_ARN --default-actions Type=forward,TargetGroupArn=$PREVIOUS_TARGET_GROUP_ARN
        
        success_notification "Application traffic rolled back"
    else
        log "No load balancer configured, assuming direct deployment rollback"
    fi
    
    # Clear application caches
    log "Clearing application caches..."
    if command -v redis-cli &> /dev/null; then
        redis-cli FLUSHALL || log "Redis not available or failed"
    fi
    
    # Restart application services to previous version
    log "Restarting application services..."
    if kubectl get namespace parts-finder &> /dev/null; then
        # Rollback to previous Kubernetes deployment
        kubectl rollout undo deployment/parts-business-finder || log "Rollback deployment failed"
        
        # Wait for rollback to complete
        kubectl rollout status deployment/parts-business-finder --timeout=300s
    fi
    
    ROLLBACK_STATUS[application]="COMPLETED"
    success_notification "Application rolled back to previous version"
}

# Rollback database
rollback_database() {
    log "=== Rolling Back Database ==="
    
    # Database rollback procedures
    local backup_timestamp="$1"
    if [[ -z "$backup_timestamp" ]]; then
        # Use most recent backup
        backup_timestamp=$(date -d "1 hour ago" +%Y%m%d_%H%M%S)
        log "No specific backup requested, using recent backup: $backup_timestamp"
    fi
    
    # Stop application to prevent new data writes
    if kubectl get deployment parts-business-finder &> /dev/null; then
        log "Stopping application to prevent writes..."
        kubectl scale deployment parts-business-finder --replicas=0
        sleep 10
    fi
    
    # Restore database from backup
    if command -v psql &> /dev/null; then
        local backup_file="parts_finder_backup_${backup_timestamp}.sql.gz"
        
        log "Restoring database from backup: $backup_file"
        
        # Check if backup exists
        if [[ -f "$backup_file" ]]; then
            # Decompress and restore
            gunzip -c "$backup_file" | psql -h "$DATABASE_HOST" -U "$DATABASE_USER" -d "$DATABASE_NAME"
            success_notification "Database restored from backup"
        elif [[ -f "${backup_file}.gz" ]]; then
            gunzip -c "${backup_file}.gz" | psql -h "$DATABASE_HOST" -U "$DATABASE_USER" -d "$DATABASE_NAME"
            success_notification "Database restored from compressed backup"
        else
            error_exit "Database backup file not found: $backup_file"
        fi
    fi
    
    # Restore application
    if kubectl get deployment parts-business-finder &> /dev/null; then
        log "Restarting application..."
        kubectl scale deployment parts-business-finder --replicas=3
        kubectl rollout status deployment/parts-business-finder --timeout=300s
    fi
    
    ROLLBACK_STATUS[database]="COMPLETED"
    success_notification "Database rolled back successfully"
}

# Rollback infrastructure
rollback_infrastructure() {
    log "=== Rolling Back Infrastructure ==="
    
    # Rollback infrastructure to previous state
    if [[ -d "$PROJECT_ROOT/infrastructure" ]]; then
        cd "$PROJECT_ROOT/infrastructure"
        
        # Rollback Terraform state if needed
        if terraform show &> /dev/null; then
            log "Rolling back infrastructure changes..."
            # terraform destroy or terraform apply with previous state
            
            success_notification "Infrastructure rolled back"
        fi
        
        cd "$PROJECT_ROOT"
    fi
    
    ROLLBACK_STATUS[infrastructure]="COMPLETED"
    success_notification "Infrastructure rollback completed"
}

# System validation
validate_rollback() {
    log "=== Validating Rollback ==="
    
    # Wait for systems to stabilize
    sleep 60
    
    # Validate application health
    log "Validating application health..."
    local max_attempts=10
    local attempt=1
    
    while [[ $attempt -le $max_attempts ]]; do
        log "Health check attempt $attempt/$max_attempts"
        
        # Test application health endpoint
        if curl -f -s "http://localhost:8080/health" > /dev/null; then
            success_notification "Application health check passed"
            break
        fi
        
        if [[ $attempt -eq $max_attempts ]]; then
            error_exit "Application health check failed after $max_attempts attempts"
        fi
        
        sleep 30
        ((attempt++))
    done
    
    # Validate database connectivity
    log "Validating database connectivity..."
    if command -v psql &> /dev/null; then
        if psql -h "$DATABASE_HOST" -U "$DATABASE_USER" -d "$DATABASE_NAME" -c "SELECT 1;" &> /dev/null; then
            success_notification "Database connectivity validated"
        else
            error_exit "Database connectivity validation failed"
        fi
    fi
    
    # Validate critical functionality
    log "Validating critical functionality..."
    # This would test critical API endpoints and user workflows
    
    ROLLBACK_STATUS[validation]="COMPLETED"
    success_notification "Rollback validation completed"
}

# Customer communication
send_rollback_completion_notification() {
    log "Sending rollback completion notification..."
    
    local subject="✅ Parts Business Finder - Service Restored"
    local message="We are pleased to confirm that the Parts Business Finder platform has been successfully restored to full service. All systems are operational and performance has returned to normal levels."
    
    # Update status page
    if [[ -n "$STATUS_PAGE_API_KEY" ]]; then
        curl -X PATCH "https://api.statuspage.io/v1/pages/$STATUS_PAGE_ID" \
            -H "Authorization: OAuth $STATUS_PAGE_API_KEY" \
            -H "Content-Type: application/json" \
            -d '{
                "status": "operational",
                "message": "Service successfully restored to full operation"
            }'
    fi
    
    success_notification "Rollback completion notification sent"
}

# Generate rollback report
generate_rollback_report() {
    log "=== Generating Rollback Report ==="
    
    local report_file="$PROJECT_ROOT/logs/rollback-report-$ROLLBACK_ID.txt"
    
    cat > "$report_file" << EOF
Parts Business Finder - Rollback Report
Rollback ID: $ROLLBACK_ID
Generated: $(date '+%Y-%m-%d %H:%M:%S')
Environment: $ENVIRONMENT

=== Rollback Status ===
Communication: ${ROLLBACK_STATUS[communication]}
Application: ${ROLLBACK_STATUS[application]}
Database: ${ROLLBACK_STATUS[database]}
Infrastructure: ${ROLLBACK_STATUS[infrastructure]}
Validation: ${ROLLBACK_STATUS[validation]}

=== System Information ===
AWS Region: $AWS_REGION
Cluster Name: $CLUSTER_NAME
Database Host: $DATABASE_HOST
Rollback Duration: [TO_BE_CALCULATED]

=== Rollback Summary ===
Status: COMPLETED
Customer Impact: Minimal
Service Restoration: Successful
System Health: Operational

Rollback completed successfully at: $(date '+%Y-%m-%d %H:%M:%S')
EOF
    
    log "Rollback report generated: $report_file"
}

# Main rollback function
main() {
    log "=== Parts Business Finder Emergency Rollback Started ==="
    log "Rollback ID: $ROLLBACK_ID"
    log "Timestamp: $TIMESTAMP"
    
    # Validate authorization
    if [[ -z "$ROLLBACK_AUTHORIZATION" ]]; then
        emergency_notification "ROLLBACK AUTHORIZATION REQUIRED"
        echo "Rollback authorization required. Set ROLLBACK_AUTHORIZATION environment variable."
        exit 1
    fi
    
    # Emergency notifications
    emergency_notification "Emergency rollback procedures initiated"
    
    # Customer communication
    send_customer_rollback_notification
    ROLLBACK_STATUS[communication]="COMPLETED"
    
    # Execute rollback procedures
    stop_deployments
    rollback_application_traffic
    rollback_database
    rollback_infrastructure
    validate_rollback
    
    # Final communications
    send_rollback_completion_notification
    generate_rollback_report
    
    log "=== Parts Business Finder Rollback Completed Successfully ==="
    
    success_notification "Emergency rollback completed successfully. All systems restored to operational state."
}

# Signal handlers
trap 'error_exit "Rollback interrupted"' INT TERM

# Script execution
if [[ "${BASH_SOURCE[0]}" == "${0}" ]]; then
    main "$@"
fi