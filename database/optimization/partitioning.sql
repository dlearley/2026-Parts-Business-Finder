-- =====================================================
-- 2026 Parts Business Finder - Partitioning Strategy
-- Time-based partitioning for large tables to improve performance
-- =====================================================

-- Enable necessary extensions
CREATE EXTENSION IF NOT EXISTS btree_gist;
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- =====================================================
-- ACTIVITIES PARTITIONING
-- =====================================================

-- Drop existing activities table if it exists and recreate as partitioned
DROP TABLE IF EXISTS activities CASCADE;
DROP TABLE IF EXISTS activities_partition CASCADE;

-- Create partitioned activities table
CREATE TABLE activities_partition (
    id BIGSERIAL NOT NULL,
    organization_id UUID NOT NULL,
    user_id UUID,
    entity_id UUID NOT NULL,
    entity_type VARCHAR(50) NOT NULL,
    action VARCHAR(100) NOT NULL,
    description TEXT,
    data JSONB,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    deleted_at TIMESTAMP
) PARTITION BY RANGE (created_at);

-- Create partitions for activities (monthly)
-- Current quarter
CREATE TABLE activities_2025_q1 PARTITION OF activities_partition
    FOR VALUES FROM ('2025-01-01') TO ('2025-04-01');

CREATE TABLE activities_2025_q2 PARTITION OF activities_partition
    FOR VALUES FROM ('2025-04-01') TO ('2025-07-01');

CREATE TABLE activities_2025_q3 PARTITION OF activities_partition
    FOR VALUES FROM ('2025-07-01') TO ('2025-10-01');

CREATE TABLE activities_2025_q4 PARTITION OF activities_partition
    FOR VALUES FROM ('2025-10-01') TO ('2026-01-01');

-- Future partitions
CREATE TABLE activities_2026_q1 PARTITION OF activities_partition
    FOR VALUES FROM ('2026-01-01') TO ('2026-04-01');

CREATE TABLE activities_2026_q2 PARTITION OF activities_partition
    FOR VALUES FROM ('2026-04-01') TO ('2026-07-01');

CREATE TABLE activities_2026_q3 PARTITION OF activities_partition
    FOR VALUES FROM ('2026-07-01') TO ('2026-10-01');

CREATE TABLE activities_2026_q4 PARTITION OF activities_partition
    FOR VALUES FROM ('2026-10-01') TO ('2027-01-01');

-- Create the main activities view for application compatibility
CREATE VIEW activities AS 
SELECT * FROM activities_partition;

-- =====================================================
-- AUDIT LOGS PARTITIONING
-- =====================================================

-- Drop existing audit_logs table if exists and recreate as partitioned
DROP TABLE IF EXISTS audit_logs CASCADE;
DROP TABLE IF EXISTS audit_logs_partition CASCADE;

-- Create partitioned audit_logs table
CREATE TABLE audit_logs_partition (
    id BIGSERIAL NOT NULL,
    organization_id UUID NOT NULL,
    user_id UUID,
    entity_id UUID,
    entity_type VARCHAR(50),
    action VARCHAR(100) NOT NULL,
    resource_type VARCHAR(50),
    resource_id UUID,
    changes JSONB,
    metadata JSONB,
    ip_address INET,
    user_agent TEXT,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    deleted_at TIMESTAMP
) PARTITION BY RANGE (created_at);

-- Create partitions for audit_logs (monthly)
-- Current year
CREATE TABLE audit_logs_2025_01 PARTITION OF audit_logs_partition
    FOR VALUES FROM ('2025-01-01') TO ('2025-02-01');

CREATE TABLE audit_logs_2025_02 PARTITION OF audit_logs_partition
    FOR VALUES FROM ('2025-02-01') TO ('2025-03-01');

CREATE TABLE audit_logs_2025_03 PARTITION OF audit_logs_partition
    FOR VALUES FROM ('2025-03-01') TO ('2025-04-01');

CREATE TABLE audit_logs_2025_04 PARTITION OF audit_logs_partition
    FOR VALUES FROM ('2025-04-01') TO ('2025-05-01');

CREATE TABLE audit_logs_2025_05 PARTITION OF audit_logs_partition
    FOR VALUES FROM ('2025-05-01') TO ('2025-06-01');

CREATE TABLE audit_logs_2025_06 PARTITION OF audit_logs_partition
    FOR VALUES FROM ('2025-06-01') TO ('2025-07-01');

CREATE TABLE audit_logs_2025_07 PARTITION OF audit_logs_partition
    FOR VALUES FROM ('2025-07-01') TO ('2025-08-01');

CREATE TABLE audit_logs_2025_08 PARTITION OF audit_logs_partition
    FOR VALUES FROM ('2025-08-01') TO ('2025-09-01');

CREATE TABLE audit_logs_2025_09 PARTITION OF audit_logs_partition
    FOR VALUES FROM ('2025-09-01') TO ('2025-10-01');

CREATE TABLE audit_logs_2025_10 PARTITION OF audit_logs_partition
    FOR VALUES FROM ('2025-10-01') TO ('2025-11-01');

CREATE TABLE audit_logs_2025_11 PARTITION OF audit_logs_partition
    FOR VALUES FROM ('2025-11-01') TO ('2025-12-01');

CREATE TABLE audit_logs_2025_12 PARTITION OF audit_logs_partition
    FOR VALUES FROM ('2025-12-01') TO ('2026-01-01');

-- Future partitions
CREATE TABLE audit_logs_2026_01 PARTITION OF audit_logs_partition
    FOR VALUES FROM ('2026-01-01') TO ('2026-02-01');

CREATE TABLE audit_logs_2026_02 PARTITION OF audit_logs_partition
    FOR VALUES FROM ('2026-02-01') TO ('2026-03-01');

-- Create the main audit_logs view for application compatibility
CREATE VIEW audit_logs AS 
SELECT * FROM audit_logs_partition;

-- =====================================================
-- WEBHOOK DELIVERIES PARTITIONING
-- =====================================================

-- Drop existing webhook_deliveries table if exists
DROP TABLE IF EXISTS webhook_deliveries CASCADE;
DROP TABLE IF EXISTS webhook_deliveries_partition CASCADE;

-- Create partitioned webhook_deliveries table
CREATE TABLE webhook_deliveries_partition (
    id BIGSERIAL NOT NULL,
    webhook_id UUID NOT NULL,
    event_type VARCHAR(100) NOT NULL,
    payload JSONB NOT NULL,
    response_status INTEGER,
    response_body TEXT,
    error_message TEXT,
    retry_count INTEGER DEFAULT 0,
    next_retry_at TIMESTAMP,
    delivered_at TIMESTAMP,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    deleted_at TIMESTAMP
) PARTITION BY RANGE (created_at);

-- Create partitions for webhook_deliveries (monthly)
-- Current year
CREATE TABLE webhook_deliveries_2025_q1 PARTITION OF webhook_deliveries_partition
    FOR VALUES FROM ('2025-01-01') TO ('2025-04-01');

CREATE TABLE webhook_deliveries_2025_q2 PARTITION OF webhook_deliveries_partition
    FOR VALUES FROM ('2025-04-01') TO ('2025-07-01');

CREATE TABLE webhook_deliveries_2025_q3 PARTITION OF webhook_deliveries_partition
    FOR VALUES FROM ('2025-07-01') TO ('2025-10-01');

CREATE TABLE webhook_deliveries_2025_q4 PARTITION OF webhook_deliveries_partition
    FOR VALUES FROM ('2025-10-01') TO ('2026-01-01');

-- Future partitions
CREATE TABLE webhook_deliveries_2026_q1 PARTITION OF webhook_deliveries_partition
    FOR VALUES FROM ('2026-01-01') TO ('2026-04-01');

CREATE TABLE webhook_deliveries_2026_q2 PARTITION OF webhook_deliveries_partition
    FOR VALUES FROM ('2026-04-01') TO ('2026-07-01');

-- Create the main webhook_deliveries view for application compatibility
CREATE VIEW webhook_deliveries AS 
SELECT * FROM webhook_deliveries_partition;

-- =====================================================
-- API LOGS PARTITIONING
-- =====================================================

-- Drop existing api_logs table if exists
DROP TABLE IF EXISTS api_logs CASCADE;
DROP TABLE IF EXISTS api_logs_partition CASCADE;

-- Create partitioned api_logs table
CREATE TABLE api_logs_partition (
    id BIGSERIAL NOT NULL,
    organization_id UUID,
    user_id UUID,
    api_key_id UUID,
    endpoint VARCHAR(255) NOT NULL,
    method VARCHAR(10) NOT NULL,
    request_headers JSONB,
    request_body JSONB,
    response_status INTEGER NOT NULL,
    response_headers JSONB,
    response_body JSONB,
    ip_address INET,
    user_agent TEXT,
    execution_time INTEGER, -- milliseconds
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) PARTITION BY RANGE (created_at);

-- Create partitions for api_logs (daily for high-volume API)
-- Current month
CREATE TABLE api_logs_2025_01_01 PARTITION OF api_logs_partition
    FOR VALUES FROM ('2025-01-01') TO ('2025-01-02');

CREATE TABLE api_logs_2025_01_02 PARTITION OF api_logs_partition
    FOR VALUES FROM ('2025-01-02') TO ('2025-01-03');

-- Continue for current month (example - would need all days)
-- For production, use the partition generation script

-- Create the main api_logs view for application compatibility
CREATE VIEW api_logs AS 
SELECT * FROM api_logs_partition;

-- =====================================================
-- PARTITION-SPECIFIC INDEXES
-- =====================================================

-- Activities partition indexes (these will be inherited by partitions)
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_activities_partition_org_created 
    ON activities_partition(organization_id, created_at DESC);

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_activities_partition_entity_type_created 
    ON activities_partition(entity_type, created_at DESC);

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_activities_partition_user_created 
    ON activities_partition(user_id, created_at DESC);

-- Audit logs partition indexes
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_audit_logs_partition_org_created 
    ON audit_logs_partition(organization_id, created_at DESC);

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_audit_logs_partition_action_created 
    ON audit_logs_partition(action, created_at DESC);

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_audit_logs_partition_entity_type 
    ON audit_logs_partition(entity_type, entity_id);

-- Webhook deliveries partition indexes
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_webhook_deliveries_partition_webhook_created 
    ON webhook_deliveries_partition(webhook_id, created_at DESC);

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_webhook_deliveries_partition_event_created 
    ON webhook_deliveries_partition(event_type, created_at DESC);

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_webhook_deliveries_partition_status_created 
    ON webhook_deliveries_partition(response_status, created_at DESC);

-- API logs partition indexes
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_api_logs_partition_org_created 
    ON api_logs_partition(organization_id, created_at DESC);

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_api_logs_partition_endpoint_method 
    ON api_logs_partition(endpoint, method, created_at DESC);

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_api_logs_partition_user_created 
    ON api_logs_partition(user_id, created_at DESC);

-- =====================================================
-- PARTITION MAINTENANCE FUNCTIONS
-- =====================================================

-- Function to create monthly partitions for activities
CREATE OR REPLACE FUNCTION create_activities_partitions(
    start_date DATE,
    end_date DATE
) RETURNS INTEGER AS $$
DECLARE
    current_date DATE := start_date;
    partition_name TEXT;
    partition_count INTEGER := 0;
    next_date DATE;
BEGIN
    WHILE current_date < end_date LOOP
        next_date := (current_date + INTERVAL '1 month')::DATE;
        
        -- Create partition name based on quarter
        partition_name := 'activities_' || 
            EXTRACT(YEAR FROM current_date) || '_q' || 
            ((EXTRACT(QUARTER FROM current_date))::TEXT);
        
        -- Check if partition already exists
        IF NOT EXISTS (
            SELECT 1 FROM pg_class c
            JOIN pg_namespace n ON n.oid = c.relnamespace
            WHERE n.nspname = 'public' 
            AND c.relname = partition_name
        ) THEN
            EXECUTE format(
                'CREATE TABLE %I PARTITION OF activities_partition
                 FOR VALUES FROM (%L) TO (%L)',
                partition_name,
                current_date,
                next_date
            );
            partition_count := partition_count + 1;
        END IF;
        
        current_date := next_date;
    END LOOP;
    
    RETURN partition_count;
END;
$$ LANGUAGE plpgsql;

-- Function to create monthly partitions for audit logs
CREATE OR REPLACE FUNCTION create_audit_log_partitions(
    start_date DATE,
    end_date DATE
) RETURNS INTEGER AS $$
DECLARE
    current_date DATE := start_date;
    partition_name TEXT;
    partition_count INTEGER := 0;
    next_date DATE;
BEGIN
    WHILE current_date < end_date LOOP
        next_date := (current_date + INTERVAL '1 month')::DATE;
        
        -- Create partition name
        partition_name := 'audit_logs_' || 
            EXTRACT(YEAR FROM current_date) || '_' || 
            LPAD(EXTRACT(MONTH FROM current_date)::TEXT, 2, '0');
        
        -- Check if partition already exists
        IF NOT EXISTS (
            SELECT 1 FROM pg_class c
            JOIN pg_namespace n ON n.oid = c.relnamespace
            WHERE n.nspname = 'public' 
            AND c.relname = partition_name
        ) THEN
            EXECUTE format(
                'CREATE TABLE %I PARTITION OF audit_logs_partition
                 FOR VALUES FROM (%L) TO (%L)',
                partition_name,
                current_date,
                next_date
            );
            partition_count := partition_count + 1;
        END IF;
        
        current_date := next_date;
    END LOOP;
    
    RETURN partition_count;
END;
$$ LANGUAGE plpgsql;

-- Function to create daily partitions for API logs
CREATE OR REPLACE FUNCTION create_api_log_partitions(
    start_date DATE,
    end_date DATE
) RETURNS INTEGER AS $$
DECLARE
    current_date DATE := start_date;
    partition_name TEXT;
    partition_count INTEGER := 0;
    next_date DATE;
BEGIN
    WHILE current_date < end_date LOOP
        next_date := (current_date + INTERVAL '1 day')::DATE;
        
        -- Create partition name
        partition_name := 'api_logs_' || 
            EXTRACT(YEAR FROM current_date) || '_' || 
            LPAD(EXTRACT(MONTH FROM current_date)::TEXT, 2, '0') || '_' ||
            LPAD(EXTRACT(DAY FROM current_date)::TEXT, 2, '0');
        
        -- Check if partition already exists
        IF NOT EXISTS (
            SELECT 1 FROM pg_class c
            JOIN pg_namespace n ON n.oid = c.relnamespace
            WHERE n.nspname = 'public' 
            AND c.relname = partition_name
        ) THEN
            EXECUTE format(
                'CREATE TABLE %I PARTITION OF api_logs_partition
                 FOR VALUES FROM (%L) TO (%L)',
                partition_name,
                current_date,
                next_date
            );
            partition_count := partition_count + 1;
        END IF;
        
        current_date := next_date;
    END LOOP;
    
    RETURN partition_count;
END;
$$ LANGUAGE plpgsql;

-- =====================================================
-- PARTITION CLEANUP FUNCTIONS
-- =====================================================

-- Function to drop old partitions (for maintenance)
CREATE OR REPLACE FUNCTION drop_old_partitions(
    table_name TEXT,
    cutoff_date DATE
) RETURNS INTEGER AS $$
DECLARE
    partition_name TEXT;
    partition_count INTEGER := 0;
    r RECORD;
BEGIN
    -- Handle activities partitions
    IF table_name = 'activities' THEN
        FOR r IN 
            SELECT c.relname as partition_name
            FROM pg_class c
            JOIN pg_namespace n ON n.oid = c.relnamespace
            WHERE n.nspname = 'public' 
            AND c.relname LIKE 'activities_%'
            AND c.relname IN (
                SELECT c.relname
                FROM pg_class c
                JOIN pg_inherits i ON i.inhrelid = c.oid
                WHERE c.relkind = 'r'
                AND i.inhparent = (SELECT oid FROM pg_class WHERE relname = 'activities_partition')
            )
        LOOP
            -- Extract date from partition name and compare
            -- This is a simplified example - in production you'd want more robust date parsing
            EXECUTE format('DROP TABLE IF EXISTS %I', r.partition_name);
            partition_count := partition_count + 1;
        END LOOP;
    END IF;
    
    -- Handle other table types similarly...
    
    RETURN partition_count;
END;
$$ LANGUAGE plpgsql;

-- =====================================================
-- PARTITION MONITORING QUERIES
-- =====================================================

-- Get partition information
SELECT 
    schemaname,
    tablename,
    pg_size_pretty(pg_total_relation_size(schemaname||'.'||tablename)) as partition_size,
    pg_size_pretty(pg_relation_size(schemaname||'.'||tablename)) as data_size,
    pg_size_pretty(pg_total_relation_size(schemaname||'.'||tablename) - pg_relation_size(schemaname||'.'||tablename)) as index_size,
    (SELECT COUNT(*) FROM information_schema.columns WHERE table_name = tablename AND table_schema = schemaname) as column_count
FROM pg_tables 
WHERE tablename LIKE '%_partition' OR tablename LIKE '%_20%'
ORDER BY pg_total_relation_size(schemaname||'.'||tablename) DESC;

-- Check for partitions without recent data
SELECT 
    c.relname as partition_name,
    pg_size_pretty(pg_relation_size(n.nspname||'.'||c.relname)) as size,
    (SELECT MAX(created_at) FROM information_schema.tables WHERE table_name = c.relname) as last_activity,
    CASE 
        WHEN (SELECT MAX(created_at) FROM information_schema.tables WHERE table_name = c.relname) < CURRENT_DATE - INTERVAL '6 months' 
        THEN 'Consider dropping'
        ELSE 'Active'
    END as status
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public' 
AND (c.relname LIKE 'activities_%' OR c.relname LIKE 'audit_logs_%')
ORDER BY c.relname;