#!/bin/bash
# =====================================================
# 2026 Parts Business Finder - Slow Query Analysis Script
# Analyzes and optimizes slow queries for sub-100ms performance
# =====================================================

set -e

# Configuration
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
LOG_DIR="/var/log/parts-finder"
DB_NAME="${DB_NAME:-parts_finder}"
DB_USER="${DB_USER:-postgres}"
DB_HOST="${DB_HOST:-localhost}"
DB_PORT="${DB_PORT:-5432}"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Logging function
log() {
    echo -e "${GREEN}[$(date +'%Y-%m-%d %H:%M:%S')]${NC} $1"
}

warn() {
    echo -e "${YELLOW}[$(date +'%Y-%m-%d %H:%M:%S')] WARNING:${NC} $1"
}

error() {
    echo -e "${RED}[$(date +'%Y-%m-%d %H:%M:%S')] ERROR:${NC} $1"
}

# Create log directory if it doesn't exist
mkdir -p "$LOG_DIR"

# Function to check database connectivity
check_db_connection() {
    log "Checking database connection..."
    if ! psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" -c "SELECT 1;" > /dev/null 2>&1; then
        error "Cannot connect to database $DB_NAME on $DB_HOST:$DB_PORT"
        exit 1
    fi
    log "Database connection successful"
}

# Function to analyze slow queries
analyze_slow_queries() {
    log "Analyzing slow queries..."
    
    local output_file="$LOG_DIR/slow_queries_$(date +'%Y%m%d_%H%M%S').sql"
    
    cat > "$output_file" << 'EOF'
-- Slow query analysis report
-- Generated: $(date)

-- Enable pg_stat_statements if not already enabled
CREATE EXTENSION IF NOT EXISTS pg_stat_statements;

-- Top 20 slowest queries by average execution time
SELECT 
    query,
    calls,
    ROUND(total_time::numeric, 2) as total_time_ms,
    ROUND(mean_time::numeric, 2) as mean_time_ms,
    ROUND(min_time::numeric, 2) as min_time_ms,
    ROUND(max_time::numeric, 2) as max_time_ms,
    rows,
    ROUND(100.0 * shared_blks_hit / nullif(shared_blks_hit + shared_blks_read, 0), 2) as cache_hit_ratio,
    CASE 
        WHEN mean_time > 1000 THEN 'CRITICAL'
        WHEN mean_time > 500 THEN 'HIGH'
        WHEN mean_time > 100 THEN 'MEDIUM'
        WHEN mean_time > 50 THEN 'LOW'
        ELSE 'GOOD'
    END as performance_category
FROM pg_stat_statements 
WHERE dbid = (SELECT oid FROM pg_database WHERE datname = current_database())
ORDER BY mean_time DESC
LIMIT 20;

-- Most frequently executed queries
SELECT 
    query,
    calls,
    ROUND(total_time::numeric, 2) as total_time_ms,
    ROUND(mean_time::numeric, 2) as mean_time_ms,
    rows,
    ROUND((total_time::numeric / calls), 2) as time_per_call_ms,
    CASE 
        WHEN calls > 10000 THEN 'VERY_HIGH_VOLUME'
        WHEN calls > 1000 THEN 'HIGH_VOLUME'
        WHEN calls > 100 THEN 'MEDIUM_VOLUME'
        ELSE 'LOW_VOLUME'
    END as volume_category
FROM pg_stat_statements 
WHERE dbid = (SELECT oid FROM pg_database WHERE datname = current_database())
ORDER BY calls DESC
LIMIT 20;

-- Queries with high I/O operations
SELECT 
    query,
    calls,
    shared_blks_hit,
    shared_blks_read,
    local_blks_hit,
    local_blks_read,
    temp_blks_read,
    temp_blks_written,
    ROUND(total_time::numeric, 2) as total_time_ms,
    ROUND(100.0 * shared_blks_hit / nullif(shared_blks_hit + shared_blks_read, 0), 2) as cache_hit_ratio,
    CASE 
        WHEN shared_blks_read > 1000 THEN 'HIGH_DISK_IO'
        WHEN shared_blks_read > 100 THEN 'MEDIUM_DISK_IO'
        ELSE 'LOW_DISK_IO'
    END as io_category
FROM pg_stat_statements 
WHERE dbid = (SELECT oid FROM pg_database WHERE datname = current_database())
ORDER BY shared_blks_read DESC
LIMIT 20;
EOF
    
    log "Slow query analysis saved to: $output_file"
    
    # Execute the analysis
    psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" -f "$output_file" \
        > "$LOG_DIR/slow_queries_results_$(date +'%Y%m%d_%H%M%S').txt" 2>&1
    
    log "Analysis complete. Check results in $LOG_DIR"
}

# Function to identify missing indexes
identify_missing_indexes() {
    log "Identifying missing indexes..."
    
    local output_file="$LOG_DIR/missing_indexes_$(date +'%Y%m%d_%H%M%S').sql"
    
    cat > "$output_file" << 'EOF'
-- Missing index analysis
-- Check for queries that could benefit from indexes

-- Queries that perform full table scans on large tables
SELECT 
    schemaname,
    tablename,
    seq_scan,
    seq_tup_read,
    idx_scan,
    idx_tup_fetch,
    n_tup_ins,
    n_tup_upd,
    n_tup_del,
    CASE 
        WHEN seq_scan > 1000 AND seq_tup_read > 100000 THEN 'NEEDS_INDEX'
        WHEN seq_scan > 100 AND seq_tup_read > 10000 THEN 'CONSIDER_INDEX'
        ELSE 'OK'
    END as index_recommendation
FROM pg_stat_user_tables 
WHERE schemaname = 'public'
AND seq_scan > 0
ORDER BY seq_tup_read DESC;

-- Index usage statistics
SELECT 
    schemaname,
    tablename,
    indexname,
    idx_scan,
    idx_tup_read,
    idx_tup_fetch,
    CASE 
        WHEN idx_scan = 0 THEN 'NEVER_USED'
        WHEN idx_scan < 100 THEN 'RARELY_USED'
        WHEN idx_scan < 1000 THEN 'OCCASIONALLY_USED'
        ELSE 'REGULARLY_USED'
    END as usage_category,
    pg_size_pretty(pg_relation_size(schemaname||'.'||indexname)) as index_size
FROM pg_stat_user_indexes 
WHERE schemaname = 'public'
ORDER BY idx_scan DESC;

-- Unused indexes that should be removed
SELECT 
    schemaname,
    tablename,
    indexname,
    pg_size_pretty(pg_relation_size(schemaname||'.'||indexname)) as index_size,
    idx_scan
FROM pg_stat_user_indexes 
WHERE schemaname = 'public'
AND idx_scan = 0
AND indexname NOT LIKE '%_pkey'
ORDER BY pg_relation_size(schemaname||'.'||indexname) DESC;
EOF
    
    log "Missing index analysis saved to: $output_file"
    
    # Execute the analysis
    psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" -f "$output_file" \
        > "$LOG_DIR/missing_indexes_results_$(date +'%Y%m%d_%H%M%S').txt" 2>&1
    
    log "Index analysis complete. Check results in $LOG_DIR"
}

# Function to analyze table bloat
analyze_table_bloat() {
    log "Analyzing table bloat..."
    
    local output_file="$LOG_DIR/table_bloat_$(date +'%Y%m%d_%H%M%S').sql"
    
    cat > "$output_file" << 'EOF'
-- Table bloat analysis
-- Identifies tables that need vacuum/reindex

-- Get table sizes
SELECT 
    schemaname,
    tablename,
    pg_size_pretty(pg_total_relation_size(schemaname||'.'||tablename)) as total_size,
    pg_size_pretty(pg_relation_size(schemaname||'.'||tablename)) as table_size,
    pg_size_pretty(pg_total_relation_size(schemaname||'.'||tablename) - pg_relation_size(schemaname||'.'||tablename)) as index_size,
    ROUND((pg_total_relation_size(schemaname||'.'||tablename) - pg_relation_size(schemaname||'.'||tablename))::numeric / pg_total_relation_size(schemaname||'.'||tablename) * 100, 2) as index_percentage,
    n_tup_ins,
    n_tup_upd,
    n_tup_del,
    n_live_tup,
    n_dead_tup,
    CASE 
        WHEN n_dead_tup > n_live_tup * 0.1 THEN 'HIGH_BLOAT'
        WHEN n_dead_tup > n_live_tup * 0.05 THEN 'MEDIUM_BLOAT'
        ELSE 'LOW_BLOAT'
    END as bloat_status
FROM pg_stat_user_tables 
WHERE schemaname = 'public'
ORDER BY pg_total_relation_size(schemaname||'.'||tablename) DESC;

-- Detailed bloat calculation
WITH 
table_stats AS (
    SELECT 
        schemaname,
        tablename,
        pg_total_relation_size(schemaname||'.'||tablename) as total_size,
        pg_relation_size(schemaname||'.'||tablename) as table_size,
        pg_total_relation_size(schemaname||'.'||tablename) - pg_relation_size(schemaname||'.'||tablename) as index_size
    FROM pg_tables 
    WHERE schemaname = 'public'
),
bloat_calc AS (
    SELECT 
        ts.schemaname,
        ts.tablename,
        ROUND(ts.table_size::numeric / 1024 / 1024, 2) as table_size_mb,
        ROUND(ts.index_size::numeric / 1024 / 1024, 2) as index_size_mb,
        ROUND(GREATEST(
            ts.total_size::numeric - (ts.table_size * 1.5),
            0
        ) / 1024 / 1024, 2) as estimated_bloat_mb,
        ROUND(
            GREATEST(
                ts.total_size::numeric - (ts.table_size * 1.5),
                0
            ) / NULLIF(ts.total_size::numeric, 0) * 100,
            2
        ) as bloat_percentage
    FROM table_stats ts
)
SELECT *
FROM bloat_calc
WHERE bloat_mb > 10  -- Only show significant bloat
ORDER BY bloat_mb DESC;
EOF
    
    log "Table bloat analysis saved to: $output_file"
    
    # Execute the analysis
    psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" -f "$output_file" \
        > "$LOG_DIR/table_bloat_results_$(date +'%Y%m%d_%H%M%S').txt" 2>&1
    
    log "Bloat analysis complete. Check results in $LOG_DIR"
}

# Function to generate optimization recommendations
generate_recommendations() {
    log "Generating optimization recommendations..."
    
    local output_file="$LOG_DIR/optimization_recommendations_$(date +'%Y%m%d_%H%M%S').txt"
    
    {
        echo "Database Optimization Recommendations"
        echo "Generated: $(date)"
        echo "=========================================="
        echo
        
        # Check cache hit ratio
        echo "1. CACHE PERFORMANCE"
        echo "-------------------"
        psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" -t -c "
            SELECT 
                'Cache Hit Ratio: ' || 
                ROUND(blks_hit::numeric / (blks_hit + blks_read) * 100, 2) || '%' as cache_info
            FROM pg_stat_database 
            WHERE datname = '$DB_NAME';
        "
        echo
        
        # Check slow queries
        echo "2. SLOW QUERY ANALYSIS"
        echo "----------------------"
        psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" -t -c "
            SELECT 
                'Slow Queries (>100ms): ' || COUNT(*) as slow_query_count
            FROM pg_stat_statements
            WHERE mean_time > 100;
        "
        echo
        
        # Check unused indexes
        echo "3. UNUSED INDEXES"
        echo "-----------------"
        psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" -t -c "
            SELECT 
                'Unused Indexes: ' || COUNT(*) as unused_indexes
            FROM pg_stat_user_indexes 
            WHERE idx_scan = 0 AND schemaname = 'public';
        "
        echo
        
        # Check table bloat
        echo "4. TABLE BLOAT"
        echo "--------------"
        psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" -t -c "
            SELECT 
                'Tables with High Bloat: ' || COUNT(*) as bloated_tables
            FROM pg_stat_user_tables 
            WHERE schemaname = 'public' 
            AND n_dead_tup > n_live_tup * 0.1;
        "
        echo
        
        echo "RECOMMENDATIONS:"
        echo "==============="
        echo "• Review slow queries and optimize with proper indexing"
        echo "• Consider removing unused indexes to save space"
        echo "• Run VACUUM ANALYZE on bloated tables"
        echo "• Monitor cache hit ratio - should be >95%"
        echo "• Consider increasing shared_buffers if cache hit ratio is low"
        echo "• Review connection pool settings for optimal performance"
        
    } > "$output_file"
    
    log "Optimization recommendations saved to: $output_file"
}

# Function to run performance baseline
run_performance_baseline() {
    log "Running performance baseline tests..."
    
    local baseline_file="$LOG_DIR/performance_baseline_$(date +'%Y%m%d_%H%M%S').txt"
    
    {
        echo "Performance Baseline Report"
        echo "Generated: $(date)"
        echo "========================="
        echo
        
        # Database health metrics
        echo "DATABASE HEALTH METRICS"
        echo "-----------------------"
        psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" -c "
            SELECT 
                'Database Size: ' || pg_size_pretty(pg_database_size('$DB_NAME')) as metric,
                'Cache Hit Ratio: ' || ROUND(blks_hit::numeric / (blks_hit + blks_read) * 100, 2) || '%' as cache_info,
                'Active Connections: ' || COUNT(CASE WHEN state = 'active' THEN 1 END) as active_conns,
                'Idle Connections: ' || COUNT(CASE WHEN state = 'idle' THEN 1 END) as idle_conns
            FROM pg_stat_activity 
            WHERE datname = '$DB_NAME';
        "
        echo
        
        # Top tables by size
        echo "TOP TABLES BY SIZE"
        echo "------------------"
        psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" -c "
            SELECT 
                schemaname||'.'||tablename as table_name,
                pg_size_pretty(pg_total_relation_size(schemaname||'.'||tablename)) as size
            FROM pg_tables 
            WHERE schemaname = 'public'
            ORDER BY pg_total_relation_size(schemaname||'.'||tablename) DESC
            LIMIT 10;
        "
        echo
        
        # Query performance summary
        echo "QUERY PERFORMANCE SUMMARY"
        echo "------------------------"
        psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" -c "
            SELECT 
                'Total Queries: ' || COUNT(*) as total_queries,
                'Average Query Time: ' || ROUND(AVG(mean_time), 2) || 'ms' as avg_time,
                'Slow Queries (>100ms): ' || COUNT(CASE WHEN mean_time > 100 THEN 1 END) as slow_queries,
                'Very Slow Queries (>1000ms): ' || COUNT(CASE WHEN mean_time > 1000 THEN 1 END) as very_slow_queries
            FROM pg_stat_statements;
        "
        
    } > "$baseline_file"
    
    log "Performance baseline saved to: $baseline_file"
}

# Function to generate index creation script
generate_index_script() {
    log "Generating index creation script..."
    
    local index_script="$LOG_DIR/create_indexes_$(date +'%Y%m%d_%H%M%S').sql"
    
    cat > "$index_script" << 'EOF'
-- Index creation script for 2026 Parts Business Finder
-- Generated based on query patterns and performance analysis

-- These indexes should be created after analyzing the slow queries
-- Run with: psql -h localhost -U postgres -d parts_finder -f create_indexes_YYYYMMDD_HHMMSS.sql

-- Always create indexes concurrently in production to avoid locking
-- BEGIN;
-- CREATE INDEX CONCURRENTLY IF NOT EXISTS ...
-- COMMIT;

-- Example index patterns (uncomment and modify as needed):

-- Leads indexes
-- CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_leads_status_created 
--     ON leads(status, created_at DESC) WHERE deleted_at IS NULL;

-- CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_leads_organization_status 
--     ON leads(organization_id, status) WHERE deleted_at IS NULL;

-- Deals indexes
-- CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_deals_stage_value 
--     ON deals(stage, value DESC) WHERE deleted_at IS NULL;

-- Activities indexes (for partitioned tables)
-- CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_activities_entity_type_created 
--     ON activities(entity_type, created_at DESC) WHERE deleted_at IS NULL;

-- Full-text search indexes
-- CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_leads_full_text_search 
--     ON leads USING GIN(to_tsvector('english', name || ' ' || COALESCE(email, '') || ' ' || COALESCE(phone, '')));

-- Remember to run ANALYZE after creating indexes:
-- ANALYZE leads;
-- ANALYZE deals;
-- ANALYZE activities;
EOF
    
    log "Index creation script saved to: $index_script"
}

# Main execution
main() {
    log "Starting slow query analysis for 2026 Parts Business Finder"
    log "Database: $DB_NAME on $DB_HOST:$DB_PORT"
    
    # Check prerequisites
    if ! command -v psql &> /dev/null; then
        error "psql command not found. Please install PostgreSQL client tools."
        exit 1
    fi
    
    # Check database connection
    check_db_connection
    
    # Run analysis components
    analyze_slow_queries
    identify_missing_indexes
    analyze_table_bloat
    generate_recommendations
    run_performance_baseline
    generate_index_script
    
    log "Analysis complete! Check $LOG_DIR for detailed results."
    log "Next steps:"
    log "1. Review slow_queries_results.txt for queries needing optimization"
    log "2. Check missing_indexes_results.txt for index recommendations"
    log "3. Run table_bloat_results.txt to identify tables needing maintenance"
    log "4. Use optimization_recommendations.txt for actionable insights"
}

# Handle script arguments
case "${1:-}" in
    "slow-queries")
        check_db_connection
        analyze_slow_queries
        ;;
    "missing-indexes")
        check_db_connection
        identify_missing_indexes
        ;;
    "table-bloat")
        check_db_connection
        analyze_table_bloat
        ;;
    "recommendations")
        check_db_connection
        generate_recommendations
        ;;
    "baseline")
        check_db_connection
        run_performance_baseline
        ;;
    "index-script")
        check_db_connection
        generate_index_script
        ;;
    "all"|"")
        main
        ;;
    *)
        echo "Usage: $0 [slow-queries|missing-indexes|table-bloat|recommendations|baseline|index-script|all]"
        echo
        echo "Options:"
        echo "  slow-queries    - Analyze slow queries only"
        echo "  missing-indexes - Identify missing indexes only"
        echo "  table-bloat     - Analyze table bloat only"
        echo "  recommendations - Generate optimization recommendations only"
        echo "  baseline        - Run performance baseline only"
        echo "  index-script    - Generate index creation script only"
        echo "  all            - Run complete analysis (default)"
        exit 1
        ;;
esac