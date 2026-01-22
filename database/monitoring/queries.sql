-- =====================================================
-- 2026 Parts Business Finder - Monitoring Queries
-- Comprehensive monitoring for database performance
-- =====================================================

-- =====================================================
-- CONNECTION POOL MONITORING
-- =====================================================

-- Active connections by state
SELECT 
    state,
    COUNT(*) as connection_count,
    ROUND(AVG(EXTRACT(EPOCH FROM (now() - state_change))), 2) as avg_duration_in_state_seconds,
    MAX(EXTRACT(EPOCH FROM (now() - state_change))) as max_duration_in_state_seconds,
    COUNT(CASE WHEN state = 'active' THEN 1 END) as active_connections,
    COUNT(CASE WHEN state = 'idle' THEN 1 END) as idle_connections,
    COUNT(CASE WHEN state = 'idle in transaction' THEN 1 END) as idle_in_transaction_connections
FROM pg_stat_activity 
WHERE datname = current_database()
GROUP BY state
ORDER BY connection_count DESC;

-- Connection pool utilization
SELECT 
    'Connection Pool Status' as metric,
    COUNT(*) as total_connections,
    COUNT(CASE WHEN state = 'active' THEN 1 END) as active_connections,
    COUNT(CASE WHEN state IN ('idle', 'idle in transaction') THEN 1 END) as idle_connections,
    ROUND((COUNT(CASE WHEN state = 'active' THEN 1 END)::numeric / COUNT(*)::numeric) * 100, 2) as active_percentage,
    ROUND((COUNT(CASE WHEN state IN ('idle', 'idle in transaction') THEN 1 END)::numeric / COUNT(*)::numeric) * 100, 2) as idle_percentage
FROM pg_stat_activity 
WHERE datname = current_database();

-- Long-running queries
SELECT 
    pid,
    usename,
    application_name,
    client_addr,
    state,
    EXTRACT(EPOCH FROM (now() - query_start)) as query_duration_seconds,
    EXTRACT(EPOCH FROM (now() - state_change)) as state_duration_seconds,
    LEFT(query, 200) as query_preview,
    CASE 
        WHEN EXTRACT(EPOCH FROM (now() - query_start)) > 300 THEN 'CRITICAL'
        WHEN EXTRACT(EPOCH FROM (now() - query_start)) > 60 THEN 'HIGH'
        WHEN EXTRACT(EPOCH FROM (now() - query_start)) > 10 THEN 'MEDIUM'
        ELSE 'NORMAL'
    END as severity
FROM pg_stat_activity 
WHERE 
    datname = current_database()
    AND state != 'idle'
    AND query_start < now() - interval '5 seconds'
ORDER BY query_start;

-- =====================================================
-- QUERY PERFORMANCE MONITORING
-- =====================================================

-- Top 20 slowest queries by average time
SELECT 
    query,
    calls,
    ROUND(total_time::numeric, 2) as total_time_ms,
    ROUND(mean_time::numeric, 2) as mean_time_ms,
    ROUND(min_time::numeric, 2) as min_time_ms,
    ROUND(max_time::numeric, 2) as max_time_ms,
    ROUND(stddev_time::numeric, 2) as stddev_time_ms,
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

-- =====================================================
-- TABLE AND INDEX MONITORING
-- =====================================================

-- Table sizes and growth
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

-- Index usage statistics
SELECT 
    schemaname,
    tablename,
    indexname,
    idx_scan,
    idx_tup_read,
    idx_tup_fetch,
    pg_size_pretty(pg_relation_size(schemaname||'.'||indexname)) as index_size,
    CASE 
        WHEN idx_scan = 0 THEN 'NEVER_USED'
        WHEN idx_scan < 100 THEN 'RARELY_USED'
        WHEN idx_scan < 1000 THEN 'OCCASIONALLY_USED'
        ELSE 'REGULARLY_USED'
    END as usage_category,
    ROUND(idx_tup_read::numeric / GREATEST(idx_scan, 1), 2) as avg_tuples_per_scan
FROM pg_stat_user_indexes 
WHERE schemaname = 'public'
ORDER BY idx_scan DESC;

-- Unused indexes that should be considered for removal
SELECT 
    schemaname,
    tablename,
    indexname,
    pg_size_pretty(pg_relation_size(schemaname||'.'||indexname)) as index_size,
    idx_scan
FROM pg_stat_user_indexes 
WHERE schemaname = 'public'
AND idx_scan = 0
ORDER BY pg_relation_size(schemaname||'.'||indexname) DESC;

-- =====================================================
-- CACHE AND BUFFER MONITORING
-- =====================================================

-- Database-wide cache hit ratio
SELECT 
    datname,
    blks_hit,
    blks_read,
    ROUND(blks_hit::numeric / (blks_hit + blks_read) * 100, 2) as cache_hit_ratio_percent,
    blks_hit,
    blks_read,
    CASE 
        WHEN blks_read = 0 THEN 'EXCELLENT'
        WHEN blks_hit::numeric / (blks_hit + blks_read) > 0.95 THEN 'GOOD'
        WHEN blks_hit::numeric / (blks_hit + blks_read) > 0.90 THEN 'ACCEPTABLE'
        WHEN blks_hit::numeric / (blks_hit + blks_read) > 0.80 THEN 'POOR'
        ELSE 'CRITICAL'
    END as cache_performance
FROM pg_stat_database 
WHERE datname = current_database();

-- Table-level buffer usage
SELECT 
    schemaname,
    tablename,
    heap_blks_hit,
    heap_blks_read,
    ROUND(heap_blks_hit::numeric / (heap_blks_hit + heap_blks_read) * 100, 2) as cache_hit_ratio_percent,
    heap_blks_hit,
    heap_blks_read,
    idx_blks_hit,
    idx_blks_read,
    CASE 
        WHEN heap_blks_read = 0 THEN 'EXCELLENT'
        WHEN heap_blks_hit::numeric / (heap_blks_hit + heap_blks_read) > 0.95 THEN 'GOOD'
        WHEN heap_blks_hit::numeric / (heap_blks_hit + heap_blks_read) > 0.90 THEN 'ACCEPTABLE'
        WHEN heap_blks_hit::numeric / (heap_blks_hit + heap_blks_read) > 0.80 THEN 'POOR'
        ELSE 'CRITICAL'
    END as cache_performance
FROM pg_statio_user_tables 
WHERE schemaname = 'public'
AND (heap_blks_hit + heap_blks_read) > 0
ORDER BY (heap_blks_hit + heap_blks_read) DESC;

-- =====================================================
-- AUTOVACUUM MONITORING
-- =====================================================

-- Autovacuum activity status
SELECT 
    schemaname,
    tablename,
    n_dead_tup,
    n_live_tup,
    ROUND(n_dead_tup::numeric / GREATEST(n_live_tup, 1) * 100, 2) as dead_tuple_percentage,
    last_vacuum,
    last_autovacuum,
    last_analyze,
    last_autoanalyze,
    autovacuum_count,
    autoanalyze_count,
    CASE 
        WHEN n_dead_tup > n_live_tup * 0.2 AND (last_autovacuum IS NULL OR last_autovacuum < now() - interval '6 hours') THEN 'CRITICAL'
        WHEN n_dead_tup > n_live_tup * 0.1 AND (last_autovacuum IS NULL OR last_autovacuum < now() - interval '12 hours') THEN 'HIGH'
        WHEN n_dead_tup > n_live_tup * 0.05 AND (last_autovacuum IS NULL OR last_autovacuum < now() - interval '24 hours') THEN 'MEDIUM'
        ELSE 'GOOD'
    END as vacuum_status
FROM pg_stat_user_tables 
WHERE schemaname = 'public'
ORDER BY (n_dead_tup::numeric / GREATEST(n_live_tup, 1)) DESC;

-- Vacuum and analyze frequency
SELECT 
    schemaname,
    tablename,
    COALESCE(last_autovacuum, last_vacuum) as last_vacuum_attempt,
    COALESCE(last_autoanalyze, last_analyze) as last_analyze_attempt,
    autovacuum_count,
    autoanalyze_count,
    EXTRACT(EPOCH FROM (now() - COALESCE(last_autovacuum, last_vacuum, 'epoch'))) as seconds_since_last_vacuum,
    EXTRACT(EPOCH FROM (now() - COALESCE(last_autoanalyze, last_analyze, 'epoch'))) as seconds_since_last_analyze,
    CASE 
        WHEN COALESCE(last_autovacuum, last_vacuum) < now() - interval '7 days' THEN 'OVERDUE'
        WHEN COALESCE(last_autovacuum, last_vacuum) < now() - interval '3 days' THEN 'DUE_SOON'
        ELSE 'CURRENT'
    END as vacuum_schedule_status
FROM pg_stat_user_tables 
WHERE schemaname = 'public'
ORDER BY seconds_since_last_vacuum DESC;

-- =====================================================
-- LOCK MONITORING
-- =====================================================

-- Current locks
SELECT 
    l.locktype,
    l.mode,
    l.granted,
    l.fastpath,
    a.usename,
    a.application_name,
    a.client_addr,
    a.state,
    EXTRACT(EPOCH FROM (now() - a.query_start)) as query_duration_seconds,
    LEFT(a.query, 100) as query_preview,
    c.relname as table_name,
    i.relname as index_name
FROM pg_locks l
LEFT JOIN pg_stat_activity a ON l.pid = a.pid
LEFT JOIN pg_class c ON l.relation = c.oid
LEFT JOIN pg_index ix ON l.relation = ix.indexrelid
LEFT JOIN pg_class i ON ix.indexrelid = i.oid
WHERE l.database = (SELECT oid FROM pg_database WHERE datname = current_database())
ORDER BY a.query_start;

-- Blocked queries
SELECT 
    blocked_locks.pid AS blocked_pid,
    blocked_activity.usename AS blocked_user,
    blocked_activity.application_name AS blocked_app,
    blocking_locks.pid AS blocking_pid,
    blocking_activity.usename AS blocking_user,
    blocking_activity.application_name AS blocking_app,
    blocked_activity.query AS blocked_statement,
    blocking_activity.query AS current_statement_in_blocking_process,
    EXTRACT(EPOCH FROM (now() - blocked_activity.query_start)) as blocked_duration_seconds
FROM pg_catalog.pg_locks blocked_locks
JOIN pg_catalog.pg_stat_activity blocked_activity ON blocked_activity.pid = blocked_locks.pid
JOIN pg_catalog.pg_locks blocking_locks ON (
    blocking_locks.locktype = blocked_locks.locktype 
    AND blocking_locks.DATABASE IS NOT DISTINCT FROM blocked_locks.DATABASE
    AND blocking_locks.relation IS NOT DISTINCT FROM blocked_locks.relation
    AND blocking_locks.page IS NOT DISTINCT FROM blocked_locks.page
    AND blocking_locks.tuple IS NOT DISTINCT FROM blocked_locks.tuple
    AND blocking_locks.virtualxid IS NOT DISTINCT FROM blocked_locks.virtualxid
    AND blocking_locks.transactionid IS NOT DISTINCT FROM blocked_locks.transactionid
    AND blocking_locks.classid IS NOT DISTINCT FROM blocked_locks.classid
    AND blocking_locks.objid IS NOT DISTINCT FROM blocked_locks.objid
    AND blocking_locks.objsubid IS NOT DISTINCT FROM blocked_locks.objsubid
    AND blocking_locks.pid != blocked_locks.pid
)
JOIN pg_catalog.pg_stat_activity blocking_activity ON blocking_activity.pid = blocking_locks.pid
WHERE NOT blocked_locks.granted
AND blocked_activity.datname = current_database();

-- =====================================================
-- REPLICATION MONITORING
-- =====================================================

-- Replication lag (if streaming replication is configured)
SELECT 
    application_name,
    client_addr,
    state,
    sync_state,
    EXTRACT(EPOCH FROM (now() - pg_last_xact_replay_timestamp())) as replication_lag_seconds,
    pg_last_xact_replay_timestamp() as last_replay_timestamp,
    write_lag,
    flush_lag,
    replay_lag
FROM pg_stat_replication
ORDER BY application_name;

-- WAL generation and archival status
SELECT 
    pg_current_wal_lsn() as current_wal_lsn,
    pg_walfile_name(pg_current_wal_lsn()) as current_wal_file,
    pg_wal_lsn_diff(pg_current_wal_lsn(), '0/0') as wal_bytes_generated,
    EXTRACT(EPOCH FROM now() - pg_postmaster_start_time()) as uptime_seconds,
    CASE 
        WHEN pg_is_in_recovery() THEN 'STANDBY'
        ELSE 'PRIMARY'
    END as server_role;

-- =====================================================
-- PERFORMANCE METRICS SUMMARY
-- =====================================================

-- Comprehensive database health dashboard
SELECT json_build_object(
    'timestamp', now(),
    'database', current_database(),
    'connections', json_build_object(
        'total', COUNT(*)::int,
        'active', COUNT(CASE WHEN state = 'active' THEN 1 END)::int,
        'idle', COUNT(CASE WHEN state = 'idle' THEN 1 END)::int,
        'idle_in_transaction', COUNT(CASE WHEN state = 'idle in transaction' THEN 1 END)::int
    ),
    'cache_performance', (
        SELECT json_build_object(
            'hit_ratio', ROUND(blks_hit::numeric / (blks_hit + blks_read) * 100, 2),
            'status', CASE 
                WHEN blks_hit::numeric / (blks_hit + blks_read) > 0.95 THEN 'EXCELLENT'
                WHEN blks_hit::numeric / (blks_hit + blks_read) > 0.90 THEN 'GOOD'
                WHEN blks_hit::numeric / (blks_hit + blks_read) > 0.80 THEN 'ACCEPTABLE'
                ELSE 'POOR'
            END
        )
        FROM pg_stat_database 
        WHERE datname = current_database()
    ),
    'slow_queries', (
        SELECT COUNT(*)::int
        FROM pg_stat_statements
        WHERE mean_time > 100
    ),
    'table_stats', (
        SELECT json_agg(
            json_build_object(
                'table', schemaname||'.'||tablename,
                'size', pg_size_pretty(pg_total_relation_size(schemaname||'.'||tablename)),
                'dead_tuples', n_dead_tup,
                'bloat_status', CASE 
                    WHEN n_dead_tup > n_live_tup * 0.1 THEN 'HIGH'
                    WHEN n_dead_tup > n_live_tup * 0.05 THEN 'MEDIUM'
                    ELSE 'LOW'
                END
            )
        )
        FROM pg_stat_user_tables
        WHERE schemaname = 'public'
        ORDER BY pg_total_relation_size(schemaname||'.'||tablename) DESC
        LIMIT 5
    ),
    'uptime', EXTRACT(EPOCH FROM (now() - pg_postmaster_start_time()))::int
) as database_health;

-- Performance trends (last 24 hours)
SELECT 
    DATE_TRUNC('hour', now() - interval '24 hours' + (generate_series * interval '1 hour')) as hour,
    0 as query_count,
    0 as avg_execution_time,
    0 as slow_query_count
-- This would need actual data collection over time
-- For now, return current snapshot
UNION ALL
SELECT 
    DATE_TRUNC('hour', now()) as hour,
    COUNT(*) as query_count,
    ROUND(AVG(mean_time), 2) as avg_execution_time,
    COUNT(CASE WHEN mean_time > 100 THEN 1 END) as slow_query_count
FROM pg_stat_statements
WHERE dbid = (SELECT oid FROM pg_database WHERE datname = current_database())
LIMIT 1;