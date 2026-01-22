-- =====================================================
-- 2026 Parts Business Finder - Database Maintenance
-- Automated maintenance scripts for optimal performance
-- =====================================================

-- =====================================================
-- AUTOVACUUM CONFIGURATION
-- =====================================================

-- Enhanced autovacuum settings for optimal performance
ALTER SYSTEM SET autovacuum = on;
ALTER SYSTEM SET autovacuum_naptime = '10s';
ALTER SYSTEM SET autovacuum_vacuum_threshold = 50;
ALTER SYSTEM SET autovacuum_vacuum_scale_factor = 0.1;
ALTER SYSTEM SET autovacuum_analyze_threshold = 50;
ALTER SYSTEM SET autovacuum_analyze_scale_factor = 0.05;
ALTER SYSTEM SET autovacuum_vacuum_cost_delay = '2ms';
ALTER SYSTEM SET autovacuum_vacuum_cost_limit = 200;
ALTER SYSTEM SET autovacuum_max_workers = 3;
ALTER SYSTEM SET autovacuum_work_mem = '256MB';

-- Per-table autovacuum settings for large tables
ALTER TABLE activities_partition SET (autovacuum_vacuum_threshold = 100);
ALTER TABLE activities_partition SET (autovacuum_vacuum_scale_factor = 0.05);
ALTER TABLE activities_partition SET (autovacuum_analyze_threshold = 50);
ALTER TABLE activities_partition SET (autovacuum_analyze_scale_factor = 0.02);

ALTER TABLE audit_logs_partition SET (autovacuum_vacuum_threshold = 100);
ALTER TABLE audit_logs_partition SET (autovacuum_vacuum_scale_factor = 0.05);
ALTER TABLE audit_logs_partition SET (autovacuum_analyze_threshold = 50);
ALTER TABLE audit_logs_partition SET (autovacuum_analyze_scale_factor = 0.02);

ALTER TABLE webhook_deliveries_partition SET (autovacuum_vacuum_threshold = 100);
ALTER TABLE webhook_deliveries_partition SET (autovacuum_vacuum_scale_factor = 0.05);
ALTER TABLE webhook_deliveries_partition SET (autovacuum_analyze_threshold = 50);
ALTER TABLE webhook_deliveries_partition SET (autovacuum_analyze_scale_factor = 0.02);

-- =====================================================
-- MAINTENANCE FUNCTIONS
-- =====================================================

-- Function to perform comprehensive table maintenance
CREATE OR REPLACE FUNCTION perform_table_maintenance(
    table_name TEXT,
    analyze_only BOOLEAN DEFAULT FALSE
) RETURNS JSON AS $$
DECLARE
    result JSON;
    table_size_before BIGINT;
    table_size_after BIGINT;
    index_count INTEGER;
    maintenance_result TEXT;
BEGIN
    -- Get table size before maintenance
    SELECT pg_total_relation_size('public.'||table_name) INTO table_size_before;
    
    -- Get index count
    SELECT COUNT(*) INTO index_count 
    FROM pg_indexes 
    WHERE schemaname = 'public' AND tablename = table_name;
    
    -- Perform maintenance
    IF analyze_only THEN
        EXECUTE format('ANALYZE %I', table_name);
        maintenance_result := format('ANALYZE completed for %s (indexes: %s)', table_name, index_count);
    ELSE
        EXECUTE format('VACUUM ANALYZE %I', table_name);
        maintenance_result := format('VACUUM ANALYZE completed for %s (indexes: %s)', table_name, index_count);
    END IF;
    
    -- Get table size after maintenance
    SELECT pg_total_relation_size('public.'||table_name) INTO table_size_after;
    
    -- Build result
    result := json_build_object(
        'table_name', table_name,
        'size_before', pg_size_pretty(table_size_before),
        'size_after', pg_size_pretty(table_size_after),
        'size_reduction_bytes', table_size_before - table_size_after,
        'index_count', index_count,
        'maintenance_action', CASE WHEN analyze_only THEN 'ANALYZE' ELSE 'VACUUM ANALYZE' END,
        'result', maintenance_result
    );
    
    RETURN result;
END;
$$ LANGUAGE plpgsql;

-- Function to analyze table bloat
CREATE OR REPLACE FUNCTION analyze_table_bloat(
    min_size_mb NUMERIC DEFAULT 100
) RETURNS TABLE (
    schemaname TEXT,
    tablename TEXT,
    table_size_mb NUMERIC,
    index_size_mb NUMERIC,
    bloat_mb NUMERIC,
    bloat_percent NUMERIC,
    waste_per_tuple NUMERIC
) AS $$
BEGIN
    RETURN QUERY
    WITH 
    -- Get actual table and index sizes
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
    -- Calculate estimated bloat
    bloat_calc AS (
        SELECT 
            ts.schemaname,
            ts.tablename,
            ROUND(ts.table_size::numeric / 1024 / 1024, 2) as table_size_mb,
            ROUND(ts.index_size::numeric / 1024 / 1024, 2) as index_size_mb,
            ROUND(GREATEST(
                ts.total_size::numeric - (ts.table_size * 1.5),
                0
            ) / 1024 / 1024, 2) as bloat_mb,
            ROUND(
                GREATEST(
                    ts.total_size::numeric - (ts.table_size * 1.5),
                    0
                ) / NULLIF(ts.total_size::numeric, 0) * 100,
                2
            ) as bloat_percent,
            CASE 
                WHEN ts.table_size > 0 THEN
                    ROUND(
                        (GREATEST(ts.total_size::numeric - (ts.table_size * 1.5), 0))::numeric / 
                        GREATEST(pg_class.reltuples, 1),
                        2
                    )
                ELSE 0
            END as waste_per_tuple
        FROM table_stats ts
        JOIN pg_class ON pg_class.relname = ts.tablename
        WHERE ts.total_size > (min_size_mb * 1024 * 1024)
    )
    SELECT *
    FROM bloat_calc
    WHERE bloat_mb > 0
    ORDER BY bloat_mb DESC;
END;
$$ LANGUAGE plpgsql;

-- Function to perform index maintenance
CREATE OR REPLACE FUNCTION perform_index_maintenance(
    table_name TEXT DEFAULT NULL,
    reindex_bloat_threshold NUMERIC DEFAULT 20.0
) RETURNS JSON AS $$
DECLARE
    result JSON;
    index_name TEXT;
    index_size BIGINT;
    table_size BIGINT;
    bloat_percent NUMERIC;
    reindexed_count INTEGER := 0;
    total_indexes INTEGER := 0;
    maintenance_results JSON[] := '{}';
BEGIN
    -- Process each index
    FOR index_name, index_size, table_size, bloat_percent IN
        SELECT 
            idx.indexname,
            pg_relation_size(idx.indexrelid),
            pg_total_relation_size('public.'||idx.tablename),
            ROUND(
                (pg_relation_size(idx.indexrelid)::numeric / 
                 pg_total_relation_size('public.'||idx.tablename)::numeric) * 100,
                2
            )
        FROM pg_indexes idx
        JOIN pg_class ON pg_class.relname = idx.tablename
        WHERE idx.schemaname = 'public'
        AND (table_name IS NULL OR idx.tablename = table_name)
        AND idx.indexname NOT LIKE '%_pkey'
    LOOP
        total_indexes := total_indexes + 1;
        
        -- Check if index needs reindexing
        IF bloat_percent > reindex_bloat_threshold THEN
            -- Perform reindex
            EXECUTE format('REINDEX INDEX %I', index_name);
            reindexed_count := reindexed_count + 1;
            
            -- Add to results
            maintenance_results := maintenance_results || 
                json_build_object(
                    'index_name', index_name,
                    'action', 'REINDEX',
                    'bloat_percent', bloat_percent,
                    'result', 'SUCCESS'
                );
        ELSE
            maintenance_results := maintenance_results || 
                json_build_object(
                    'index_name', index_name,
                    'action', 'SKIP',
                    'bloat_percent', bloat_percent,
                    'result', 'WITHIN_THRESHOLD'
                );
        END IF;
    END LOOP;
    
    -- Build final result
    result := json_build_object(
        'total_indexes', total_indexes,
        'reindexed_count', reindexed_count,
        'skipped_count', total_indexes - reindexed_count,
        'threshold', reindex_bloat_threshold,
        'maintenance_results', maintenance_results
    );
    
    RETURN result;
END;
$$ LANGUAGE plpgsql;

-- Function to analyze query performance
CREATE OR REPLACE FUNCTION analyze_query_performance(
    min_calls INTEGER DEFAULT 10,
    min_mean_time NUMERIC DEFAULT 10.0
) RETURNS TABLE (
    query TEXT,
    calls BIGINT,
    total_time NUMERIC,
    mean_time NUMERIC,
    min_time NUMERIC,
    max_time NUMERIC,
    rows BIGINT,
    hit_percent NUMERIC,
    performance_category TEXT
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        ps.query,
        ps.calls,
        ps.total_time,
        ps.mean_time,
        ps.min_time,
        ps.max_time,
        ps.rows,
        CASE 
            WHEN (ps.shared_blks_hit + ps.shared_blks_read) > 0 THEN
                ROUND((ps.shared_blks_hit::numeric / (ps.shared_blks_hit + ps.shared_blks_read)::numeric) * 100, 2)
            ELSE 0
        END as hit_percent,
        CASE 
            WHEN ps.mean_time > 1000 THEN 'CRITICAL'
            WHEN ps.mean_time > 500 THEN 'HIGH'
            WHEN ps.mean_time > 100 THEN 'MEDIUM'
            WHEN ps.mean_time > 50 THEN 'LOW'
            ELSE 'GOOD'
        END as performance_category
    FROM pg_stat_statements ps
    WHERE ps.calls >= min_calls
    AND ps.mean_time >= min_mean_time
    ORDER BY ps.mean_time DESC;
END;
$$ LANGUAGE plpgsql;

-- Function to get database health metrics
CREATE OR REPLACE FUNCTION get_database_health() RETURNS JSON AS $$
DECLARE
    result JSON;
    db_size BIGINT;
    connection_stats JSON;
    cache_hit_ratio NUMERIC;
    slow_queries_count INTEGER;
    dead_tuples_count BIGINT;
    table_stats JSON[];
BEGIN
    -- Get database size
    SELECT pg_database_size(current_database()) INTO db_size;
    
    -- Get connection stats
    SELECT json_object_agg(state, count_state) INTO connection_stats
    FROM (
        SELECT 
            state,
            COUNT(*) as count_state
        FROM pg_stat_activity 
        WHERE datname = current_database()
        GROUP BY state
    ) connection_stats;
    
    -- Calculate cache hit ratio
    SELECT 
        ROUND(
            (SUM(blks_hit)::numeric / (SUM(blks_hit) + SUM(blks_read))::numeric) * 100,
            2
        ) INTO cache_hit_ratio
    FROM pg_stat_database
    WHERE datname = current_database();
    
    -- Count slow queries
    SELECT COUNT(*) INTO slow_queries_count
    FROM pg_stat_statements
    WHERE mean_time > 100;
    
    -- Get table statistics
    SELECT json_agg(
        json_build_object(
            'table_name', schemaname||'.'||tablename,
            'table_size', pg_size_pretty(pg_total_relation_size(schemaname||'.'||tablename)),
            'dead_tuples', n_dead_tup,
            'last_autovacuum', last_autovacuum,
            'last_autoanalyze', last_autoanalyze
        )
    ) INTO table_stats
    FROM pg_stat_user_tables
    WHERE schemaname = 'public'
    ORDER BY n_tup_ins + n_tup_upd + n_tup_del DESC
    LIMIT 10;
    
    -- Build comprehensive health report
    result := json_build_object(
        'database_name', current_database(),
        'database_size', pg_size_pretty(db_size),
        'database_size_bytes', db_size,
        'cache_hit_ratio_percent', cache_hit_ratio,
        'connection_stats', connection_stats,
        'slow_queries_count', slow_queries_count,
        'database_uptime', (
            SELECT EXTRACT(EPOCH FROM (now() - pg_postmaster_start_time()))
        ),
        'top_tables', table_stats,
        'health_status', CASE 
            WHEN cache_hit_ratio > 95 THEN 'EXCELLENT'
            WHEN cache_hit_ratio > 90 THEN 'GOOD'
            WHEN cache_hit_ratio > 80 THEN 'WARNING'
            ELSE 'CRITICAL'
        END
    );
    
    RETURN result;
END;
$$ LANGUAGE plpgsql;

-- =====================================================
-- AUTOMATED MAINTENANCE JOBS
-- =====================================================

-- Daily maintenance job function
CREATE OR REPLACE FUNCTION daily_maintenance_job() RETURNS JSON AS $$
DECLARE
    result JSON;
    maintenance_results JSON[];
    table_name TEXT;
    bloat_threshold NUMERIC := 10.0;
BEGIN
    maintenance_results := '{}';
    
    -- Analyze and vacuum high-activity tables
    FOR table_name IN 
        SELECT tablename FROM pg_tables 
        WHERE schemaname = 'public' 
        AND tablename IN ('leads', 'deals', 'contacts', 'users', 'organizations')
        ORDER BY n_tup_ins + n_tup_upd + n_tup_del DESC
    LOOP
        maintenance_results := maintenance_results || 
            json_build_object(
                'table_name', table_name,
                'action', 'VACUUM ANALYZE',
                'result', perform_table_maintenance(table_name, FALSE)
            );
    END LOOP;
    
    -- Analyze partitioned tables (faster since they're smaller)
    FOR table_name IN 
        SELECT tablename FROM pg_tables 
        WHERE schemaname = 'public' 
        AND (tablename LIKE '%_partition' OR tablename LIKE '%_20%')
        ORDER BY pg_total_relation_size(schemaname||'.'||tablename) DESC
    LOOP
        maintenance_results := maintenance_results || 
            json_build_object(
                'table_name', table_name,
                'action', 'ANALYZE',
                'result', perform_table_maintenance(table_name, TRUE)
            );
    END LOOP;
    
    result := json_build_object(
        'job_type', 'daily_maintenance',
        'timestamp', now(),
        'tables_processed', array_length(maintenance_results, 1),
        'results', maintenance_results
    );
    
    RETURN result;
END;
$$ LANGUAGE plpgsql;

-- Weekly maintenance job function
CREATE OR REPLACE FUNCTION weekly_maintenance_job() RETURNS JSON AS $$
DECLARE
    result JSON;
    maintenance_results JSON[];
    bloat_tables JSON[];
    reindex_results JSON;
BEGIN
    maintenance_results := '{}';
    
    -- Analyze table bloat
    SELECT json_agg(
        json_build_object(
            'table_name', schemaname||'.'||tablename,
            'table_size_mb', table_size_mb,
            'bloat_mb', bloat_mb,
            'bloat_percent', bloat_percent,
            'action', CASE WHEN bloat_mb > 50 THEN 'REINDEX' ELSE 'MONITOR' END
        )
    ) INTO bloat_tables
    FROM analyze_table_bloat(100)
    WHERE bloat_percent > 20;
    
    -- Perform reindexing for bloated indexes
    SELECT perform_index_maintenance(NULL, 25.0) INTO reindex_results;
    
    maintenance_results := maintenance_results || 
        json_build_object(
            'job_type', 'weekly_reindex',
            'timestamp', now(),
            'bloat_analysis', bloat_tables,
            'reindex_results', reindex_results
        );
    
    result := json_build_object(
        'job_type', 'weekly_maintenance',
        'timestamp', now(),
        'maintenance_results', maintenance_results
    );
    
    RETURN result;
END;
$$ LANGUAGE plpgsql;

-- =====================================================
-- MAINTENANCE MONITORING QUERIES
-- =====================================================

-- Monitor autovacuum activity
SELECT 
    schemaname,
    tablename,
    n_dead_tup,
    n_live_tup,
    last_vacuum,
    last_autovacuum,
    last_analyze,
    last_autoanalyze,
    autovacuum_count,
    autoanalyze_count,
    CASE 
        WHEN n_dead_tup > 1000 AND last_autovacuum < now() - interval '1 day' THEN 'Needs attention'
        WHEN n_dead_tup > 100 THEN 'Monitor'
        ELSE 'Good'
    END as vacuum_status
FROM pg_stat_user_tables 
WHERE schemaname = 'public'
ORDER BY n_dead_tup DESC;

-- Check for tables with high bloat
SELECT 
    schemaname,
    tablename,
    pg_size_pretty(pg_total_relation_size(schemaname||'.'||tablename)) as table_size,
    ROUND((pg_total_relation_size(schemaname||'.'||tablename) - pg_relation_size(schemaname||'.'||tablename))::numeric / 1024 / 1024, 2) as index_size_mb,
    ROUND((pg_total_relation_size(schemaname||'.'||tablename) - pg_relation_size(schemaname||'.'||tablename))::numeric / pg_total_relation_size(schemaname||'.'||tablename) * 100, 2) as bloat_percent
FROM pg_tables 
WHERE schemaname = 'public'
AND pg_total_relation_size(schemaname||'.'||tablename) > 100 * 1024 * 1024  -- 100MB+
ORDER BY bloat_percent DESC;

-- Index usage statistics
SELECT 
    schemaname,
    tablename,
    indexname,
    idx_scan,
    idx_tup_read,
    idx_tup_fetch,
    CASE 
        WHEN idx_scan = 0 THEN 'Never used'
        WHEN idx_scan < 100 THEN 'Rarely used'
        WHEN idx_scan < 1000 THEN 'Occasionally used'
        ELSE 'Regularly used'
    END as usage_category,
    pg_size_pretty(pg_relation_size(schemaname||'.'||indexname)) as index_size
FROM pg_stat_user_indexes 
WHERE schemaname = 'public'
ORDER BY idx_scan DESC;

-- Maintenance job history (if you track it in a table)
-- This assumes you have a maintenance_log table
/*
SELECT 
    job_type,
    DATE(executed_at) as execution_date,
    COUNT(*) as executions,
    AVG((result->>'tables_processed')::integer) as avg_tables_processed,
    MAX(executed_at) as last_execution
FROM maintenance_log
WHERE executed_at >= CURRENT_DATE - INTERVAL '30 days'
GROUP BY job_type, DATE(executed_at)
ORDER BY execution_date DESC, job_type;
*/