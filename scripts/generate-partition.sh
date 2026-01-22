#!/bin/bash
# =====================================================
# 2026 Parts Business Finder - Partition Generation Script
# Automates creation and maintenance of time-based partitions
# =====================================================

set -e

# Configuration
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DB_NAME="${DB_NAME:-parts_finder}"
DB_USER="${DB_USER:-postgres}"
DB_HOST="${DB_HOST:-localhost}"
DB_PORT="${DB_PORT:-5432}"
PARTITION_RETENTION_MONTHS="${PARTITION_RETENTION_MONTHS:-12}"
BULK_PARTITION_MONTHS="${BULK_PARTITION_MONTHS:-6}"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Logging functions
log() {
    echo -e "${GREEN}[$(date +'%Y-%m-%d %H:%M:%S')]${NC} $1"
}

warn() {
    echo -e "${YELLOW}[$(date +'%Y-%m-%d %H:%M:%S')] WARNING:${NC} $1"
}

error() {
    echo -e "${RED}[$(date +'%Y-%m-%d %H:%M:%S')] ERROR:${NC} $1"
}

# Function to check database connectivity
check_db_connection() {
    log "Checking database connection..."
    if ! psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" -c "SELECT 1;" > /dev/null 2>&1; then
        error "Cannot connect to database $DB_NAME on $DB_HOST:$DB_PORT"
        exit 1
    fi
    log "Database connection successful"
}

# Function to generate partition names
generate_partition_name() {
    local table_type="$1"
    local date="$2"
    
    case "$table_type" in
        "activities")
            local year=$(date -d "$date" +%Y)
            local quarter=$(( ($(date -d "$date" +%m) - 1) / 3 + 1 ))
            echo "activities_${year}_q${quarter}"
            ;;
        "audit_logs")
            local year=$(date -d "$date" +%Y)
            local month=$(date -d "$date" +%m)
            echo "audit_logs_${year}_${month}"
            ;;
        "webhook_deliveries")
            local year=$(date -d "$date" +%Y)
            local quarter=$(( ($(date -d "$date" +%m) - 1) / 3 + 1 ))
            echo "webhook_deliveries_${year}_q${quarter}"
            ;;
        "api_logs")
            local year=$(date -d "$date" +%Y)
            local month=$(date -d "$date" +%m)
            local day=$(date -d "$date" +%d)
            echo "api_logs_${year}_${month}_${day}"
            ;;
        *)
            error "Unknown table type: $table_type"
            exit 1
            ;;
    esac
}

# Function to get next partition date
get_next_partition_date() {
    local table_type="$1"
    local base_date="$2"
    
    case "$table_type" in
        "activities"|"webhook_deliveries")
            # Quarterly partitions
            date -d "$base_date + 3 months" +%Y-%m-%d
            ;;
        "audit_logs")
            # Monthly partitions
            date -d "$base_date + 1 month" +%Y-%m-%d
            ;;
        "api_logs")
            # Daily partitions
            date -d "$base_date + 1 day" +%Y-%m-%d
            ;;
        *)
            error "Unknown table type: $table_type"
            exit 1
            ;;
    esac
}

# Function to create partitions for activities
create_activities_partitions() {
    log "Creating activities partitions..."
    
    local start_date=$(date +%Y-%m-01)  # First day of current month
    local end_date=$(date -d "$start_date + $BULK_PARTITION_MONTHS months" +%Y-%m-01)
    local current_date="$start_date"
    
    log "Creating activities partitions from $start_date to $end_date"
    
    while [[ "$current_date" < "$end_date" ]]; do
        local partition_name=$(generate_partition_name "activities" "$current_date")
        local next_date=$(get_next_partition_date "activities" "$current_date")
        
        # Check if partition already exists
        if psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" -t -c "
            SELECT 1 FROM pg_class c
            JOIN pg_namespace n ON n.oid = c.relnamespace
            WHERE n.nspname = 'public' AND c.relname = '$partition_name'
        " | grep -q 1; then
            log "Partition $partition_name already exists, skipping..."
        else
            log "Creating partition: $partition_name (${current_date} to ${next_date})"
            
            psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" << EOF
CREATE TABLE IF NOT EXISTS $partition_name PARTITION OF activities_partition
    FOR VALUES FROM ('$current_date') TO ('$next_date');

-- Create indexes for the new partition
CREATE INDEX IF NOT EXISTS idx_${partition_name}_org_created 
    ON $partition_name(organization_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_${partition_name}_entity_type_created 
    ON $partition_name(entity_type, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_${partition_name}_user_created 
    ON $partition_name(user_id, created_at DESC);

-- Analyze the new partition
ANALYZE $partition_name;
EOF
        fi
        
        current_date="$next_date"
    done
    
    log "Activities partition creation complete"
}

# Function to create partitions for audit logs
create_audit_log_partitions() {
    log "Creating audit log partitions..."
    
    local start_date=$(date +%Y-%m-01)  # First day of current month
    local end_date=$(date -d "$start_date + $BULK_PARTITION_MONTHS months" +%Y-%m-01)
    local current_date="$start_date"
    
    log "Creating audit log partitions from $start_date to $end_date"
    
    while [[ "$current_date" < "$end_date" ]]; do
        local partition_name=$(generate_partition_name "audit_logs" "$current_date")
        local next_date=$(get_next_partition_date "audit_logs" "$current_date")
        
        # Check if partition already exists
        if psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" -t -c "
            SELECT 1 FROM pg_class c
            JOIN pg_namespace n ON n.oid = c.relnamespace
            WHERE n.nspname = 'public' AND c.relname = '$partition_name'
        " | grep -q 1; then
            log "Partition $partition_name already exists, skipping..."
        else
            log "Creating partition: $partition_name (${current_date} to ${next_date})"
            
            psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" << EOF
CREATE TABLE IF NOT EXISTS $partition_name PARTITION OF audit_logs_partition
    FOR VALUES FROM ('$current_date') TO ('$next_date');

-- Create indexes for the new partition
CREATE INDEX IF NOT EXISTS idx_${partition_name}_org_created 
    ON $partition_name(organization_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_${partition_name}_action_created 
    ON $partition_name(action, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_${partition_name}_entity_type 
    ON $partition_name(entity_type, entity_id);

-- Analyze the new partition
ANALYZE $partition_name;
EOF
        fi
        
        current_date="$next_date"
    done
    
    log "Audit log partition creation complete"
}

# Function to create partitions for webhook deliveries
create_webhook_partitions() {
    log "Creating webhook delivery partitions..."
    
    local start_date=$(date +%Y-%m-01)  # First day of current month
    local end_date=$(date -d "$start_date + $BULK_PARTITION_MONTHS months" +%Y-%m-01)
    local current_date="$start_date"
    
    log "Creating webhook delivery partitions from $start_date to $end_date"
    
    while [[ "$current_date" < "$end_date" ]]; do
        local partition_name=$(generate_partition_name "webhook_deliveries" "$current_date")
        local next_date=$(get_next_partition_date "webhook_deliveries" "$current_date")
        
        # Check if partition already exists
        if psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" -t -c "
            SELECT 1 FROM pg_class c
            JOIN pg_namespace n ON n.oid = c.relnamespace
            WHERE n.nspname = 'public' AND c.relname = '$partition_name'
        " | grep -q 1; then
            log "Partition $partition_name already exists, skipping..."
        else
            log "Creating partition: $partition_name (${current_date} to ${next_date})"
            
            psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" << EOF
CREATE TABLE IF NOT EXISTS $partition_name PARTITION OF webhook_deliveries_partition
    FOR VALUES FROM ('$current_date') TO ('$next_date');

-- Create indexes for the new partition
CREATE INDEX IF NOT EXISTS idx_${partition_name}_webhook_created 
    ON $partition_name(webhook_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_${partition_name}_event_created 
    ON $partition_name(event_type, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_${partition_name}_status_created 
    ON $partition_name(response_status, created_at DESC);

-- Analyze the new partition
ANALYZE $partition_name;
EOF
        fi
        
        current_date="$next_date"
    done
    
    log "Webhook delivery partition creation complete"
}

# Function to create partitions for API logs
create_api_log_partitions() {
    log "Creating API log partitions..."
    
    local start_date=$(date +%Y-%m-%d)  # Current date
    local end_date=$(date -d "$start_date + 30 days" +%Y-%m-%d)  # Next 30 days
    local current_date="$start_date"
    
    log "Creating API log partitions from $start_date to $end_date (daily partitions)"
    
    while [[ "$current_date" < "$end_date" ]]; do
        local partition_name=$(generate_partition_name "api_logs" "$current_date")
        local next_date=$(get_next_partition_date "api_logs" "$current_date")
        
        # Check if partition already exists
        if psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" -t -c "
            SELECT 1 FROM pg_class c
            JOIN pg_namespace n ON n.oid = c.relnamespace
            WHERE n.nspname = 'public' AND c.relname = '$partition_name'
        " | grep -q 1; then
            log "Partition $partition_name already exists, skipping..."
        else
            log "Creating partition: $partition_name (${current_date} to ${next_date})"
            
            psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" << EOF
CREATE TABLE IF NOT EXISTS $partition_name PARTITION OF api_logs_partition
    FOR VALUES FROM ('$current_date') TO ('$next_date');

-- Create indexes for the new partition
CREATE INDEX IF NOT EXISTS idx_${partition_name}_org_created 
    ON $partition_name(organization_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_${partition_name}_endpoint_method 
    ON $partition_name(endpoint, method, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_${partition_name}_user_created 
    ON $partition_name(user_id, created_at DESC);

-- Analyze the new partition
ANALYZE $partition_name;
EOF
        fi
        
        current_date="$next_date"
    done
    
    log "API log partition creation complete"
}

# Function to drop old partitions
drop_old_partitions() {
    log "Dropping old partitions (older than $PARTITION_RETENTION_MONTHS months)..."
    
    local cutoff_date=$(date -d "$PARTITION_RETENTION_MONTHS months ago" +%Y-%m-%d)
    local dropped_count=0
    
    # Drop old activities partitions
    log "Checking for old activities partitions..."
    for partition in $(psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" -t -c "
        SELECT c.relname FROM pg_class c
        JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE n.nspname = 'public' 
        AND c.relname LIKE 'activities_%'
        AND c.relkind = 'r'
        ORDER BY c.relname
    " | tr -d ' '); do
        
        # Extract date from partition name and compare
        if [[ "$partition" =~ activities_([0-9]{4})_q([1-4]) ]]; then
            local year="${BASH_REMATCH[1]}"
            local quarter="${BASH_REMATCH[2]}"
            local partition_date="${year}-$(( (quarter - 1) * 3 + 1 ))-01"
            
            if [[ "$partition_date" < "$cutoff_date" ]]; then
                log "Dropping old activities partition: $partition"
                psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" -c "DROP TABLE IF EXISTS $partition CASCADE;"
                dropped_count=$((dropped_count + 1))
            fi
        fi
    done
    
    # Drop old audit log partitions
    log "Checking for old audit log partitions..."
    for partition in $(psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" -t -c "
        SELECT c.relname FROM pg_class c
        JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE n.nspname = 'public' 
        AND c.relname LIKE 'audit_logs_%'
        AND c.relkind = 'r'
        ORDER BY c.relname
    " | tr -d ' '); do
        
        # Extract date from partition name and compare
        if [[ "$partition" =~ audit_logs_([0-9]{4})_([0-9]{2}) ]]; then
            local year="${BASH_REMATCH[1]}"
            local month="${BASH_REMATCH[2]}"
            local partition_date="${year}-${month}-01"
            
            if [[ "$partition_date" < "$cutoff_date" ]]; then
                log "Dropping old audit log partition: $partition"
                psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" -c "DROP TABLE IF EXISTS $partition CASCADE;"
                dropped_count=$((dropped_count + 1))
            fi
        fi
    done
    
    log "Dropped $dropped_count old partitions"
}

# Function to show partition status
show_partition_status() {
    log "Current partition status:"
    
    echo
    echo "ACTIVITIES PARTITIONS:"
    echo "====================="
    psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" -c "
        SELECT 
            schemaname,
            tablename,
            pg_size_pretty(pg_total_relation_size(schemaname||'.'||tablename)) as size,
            (SELECT COUNT(*) FROM $tablename) as row_count
        FROM pg_tables 
        WHERE tablename LIKE 'activities_%'
        AND schemaname = 'public'
        ORDER BY tablename
    " 2>/dev/null || echo "No activities partitions found or error accessing partition data"
    
    echo
    echo "AUDIT LOG PARTITIONS:"
    echo "===================="
    psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" -c "
        SELECT 
            schemaname,
            tablename,
            pg_size_pretty(pg_total_relation_size(schemaname||'.'||tablename)) as size,
            (SELECT COUNT(*) FROM $tablename) as row_count
        FROM pg_tables 
        WHERE tablename LIKE 'audit_logs_%'
        AND schemaname = 'public'
        ORDER BY tablename
    " 2>/dev/null || echo "No audit log partitions found or error accessing partition data"
    
    echo
    echo "WEBHOOK DELIVERY PARTITIONS:"
    echo "============================"
    psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" -c "
        SELECT 
            schemaname,
            tablename,
            pg_size_pretty(pg_total_relation_size(schemaname||'.'||tablename)) as size,
            (SELECT COUNT(*) FROM $tablename) as row_count
        FROM pg_tables 
        WHERE tablename LIKE 'webhook_deliveries_%'
        AND schemaname = 'public'
        ORDER BY tablename
    " 2>/dev/null || echo "No webhook delivery partitions found or error accessing partition data"
    
    echo
    echo "API LOG PARTITIONS (last 10):"
    echo "============================"
    psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" -c "
        SELECT 
            schemaname,
            tablename,
            pg_size_pretty(pg_total_relation_size(schemaname||'.'||tablename)) as size,
            (SELECT COUNT(*) FROM $tablename) as row_count
        FROM pg_tables 
        WHERE tablename LIKE 'api_logs_%'
        AND schemaname = 'public'
        ORDER BY tablename DESC
        LIMIT 10
    " 2>/dev/null || echo "No API log partitions found or error accessing partition data"
}

# Function to run maintenance on all partitions
maintain_partitions() {
    log "Running maintenance on all partitions..."
    
    # Vacuum and analyze all partition tables
    for partition_type in activities audit_logs webhook_deliveries api_logs; do
        log "Maintaining $partition_type partitions..."
        
        for partition in $(psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" -t -c "
            SELECT c.relname FROM pg_class c
            JOIN pg_namespace n ON n.oid = c.relnamespace
            WHERE n.nspname = 'public' 
            AND c.relname LIKE '${partition_type}_%'
            AND c.relkind = 'r'
            ORDER BY c.relname
        " | tr -d ' '); do
            
            log "Running VACUUM ANALYZE on $partition"
            psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" -c "VACUUM ANALYZE $partition;"
        done
    done
    
    log "Partition maintenance complete"
}

# Main execution function
main() {
    log "Starting partition management for 2026 Parts Business Finder"
    log "Database: $DB_NAME on $DB_HOST:$DB_PORT"
    log "Retention period: $PARTITION_RETENTION_MONTHS months"
    log "Bulk creation: $BULK_PARTITION_MONTHS months ahead"
    
    # Check prerequisites
    if ! command -v psql &> /dev/null; then
        error "psql command not found. Please install PostgreSQL client tools."
        exit 1
    fi
    
    # Check database connection
    check_db_connection
    
    # Create partitions for all table types
    create_activities_partitions
    create_audit_log_partitions
    create_webhook_partitions
    create_api_log_partitions
    
    # Show current status
    show_partition_status
    
    log "Partition management complete!"
    log "Next steps:"
    log "1. Monitor partition sizes and usage"
    log "2. Consider adjusting retention period if needed"
    log "3. Set up automated cron job for regular partition creation"
    log "4. Monitor query performance to ensure partition pruning is working"
}

# Handle script arguments
case "${1:-}" in
    "create")
        check_db_connection
        create_activities_partitions
        create_audit_log_partitions
        create_webhook_partitions
        create_api_log_partitions
        ;;
    "cleanup")
        check_db_connection
        drop_old_partitions
        ;;
    "status")
        check_db_connection
        show_partition_status
        ;;
    "maintain")
        check_db_connection
        maintain_partitions
        ;;
    "all")
        main
        ;;
    *)
        echo "Usage: $0 [create|cleanup|status|maintain|all]"
        echo
        echo "Options:"
        echo "  create   - Create new partitions only"
        echo "  cleanup  - Drop old partitions only"
        echo "  status   - Show current partition status"
        echo "  maintain - Run maintenance on existing partitions"
        echo "  all      - Create new partitions and run maintenance (default)"
        exit 1
        ;;
esac