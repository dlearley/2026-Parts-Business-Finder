# Indexing Strategy - 2026 Parts Business Finder

## Overview

This document outlines the comprehensive indexing strategy for the 2026 Parts Business Finder platform. The goal is to create an optimal index structure that supports all query patterns while maintaining sub-100ms response times.

## Index Architecture

### Index Types and Usage

| Index Type | Purpose | Performance Benefit |
|------------|---------|-------------------|
| B-tree | General purpose, equality and range queries | 5-10x faster |
| GIN | Full-text search, JSONB operations | 10-50x faster for search |
| Partial | Conditional indexes for filtered queries | 2-5x faster with smaller index |
| Expression | Functions on indexed columns | 5-15x faster for computed queries |
| Composite | Multiple columns for complex queries | 10-100x faster for multi-column filters |

### Index Coverage Strategy

```
┌─────────────────────────────────────────────────────────────┐
│                    Query Coverage                         │
├─────────────────────────────────────────────────────────────┤
│  Primary Queries    │  Index Coverage    │  Expected Time  │
├─────────────────────┼────────────────────┼─────────────────┤
│ Lead listing        │ idx_leads_org...   │ <20ms           │
│ Lead search         │ GIN full-text      │ <30ms           │
│ Deal pipeline       │ idx_deals_stage... │ <25ms           │
│ Activity timeline   │ idx_activities...  │ <15ms           │
│ Organization data   │ idx_orgs_plan...   │ <10ms           │
└─────────────────────┴────────────────────┴─────────────────┘
```

## Comprehensive Index Plan

### Organizations Table Indexes

```sql
-- Core indexes for organization queries
CREATE INDEX CONCURRENTLY idx_organizations_id ON organizations(id);
CREATE INDEX CONCURRENTLY idx_organizations_plan_status ON organizations(plan, status) WHERE deleted_at IS NULL;
CREATE INDEX CONCURRENTLY idx_organizations_lower_name ON organizations(LOWER(name));

-- Performance: 95%+ cache hit rate for org lookups
```

**Expected Performance:**
- Organization lookup by ID: <5ms
- Plan-based filtering: <15ms
- Name-based search: <20ms

### Leads Table Indexes

#### Primary Query Indexes

```sql
-- Lead listing with filtering
CREATE INDEX CONCURRENTLY idx_leads_org_status_created 
    ON leads(organization_id, status, created_at DESC) 
    WHERE deleted_at IS NULL;

-- Lead search functionality
CREATE INDEX CONCURRENTLY idx_leads_full_text_search 
    ON leads USING GIN(to_tsvector('english', unaccent(name) || ' ' || unaccent(COALESCE(email, '')) || ' ' || unaccent(COALESCE(phone, ''))));

-- Owner-based filtering
CREATE INDEX CONCURRENTLY idx_leads_owner_status_created 
    ON leads(owner_id, status, created_at DESC) 
    WHERE deleted_at IS NULL;

-- Status distribution queries
CREATE INDEX CONCURRENTLY idx_leads_status_created 
    ON leads(status, created_at DESC) 
    WHERE deleted_at IS NULL;
```

**Expected Performance:**
- Lead listing with org filter: <20ms
- Full-text search: <30ms
- Owner-based queries: <15ms
- Status analytics: <10ms

#### Specialized Indexes

```sql
-- High-priority leads
CREATE INDEX CONCURRENTLY idx_leads_high_priority 
    ON leads(id) 
    WHERE deleted_at IS NULL AND priority IN ('high', 'urgent');

-- Recent leads (last 30 days)
CREATE INDEX CONCURRENTLY idx_leads_recent 
    ON leads(created_at DESC) 
    WHERE deleted_at IS NULL AND created_at >= CURRENT_DATE - INTERVAL '30 days';

-- Source tracking
CREATE INDEX CONCURRENTLY idx_leads_source_created 
    ON leads(source, created_at DESC) 
    WHERE deleted_at IS NULL;
```

### Deals Table Indexes

#### Core Deal Query Indexes

```sql
-- Deal pipeline queries
CREATE INDEX CONCURRENTLY idx_deals_org_stage_created 
    ON deals(organization_id, stage, created_at DESC) 
    WHERE deleted_at IS NULL;

-- Deal value analytics
CREATE INDEX CONCURRENTLY idx_deals_stage_value 
    ON deals(stage, value DESC) 
    WHERE deleted_at IS NULL;

-- Owner-based deal management
CREATE INDEX CONCURRENTLY idx_deals_owner_status 
    ON deals(owner_id, stage) 
    WHERE deleted_at IS NULL AND stage NOT IN ('closed_won', 'closed_lost');

-- Closed deals for revenue tracking
CREATE INDEX CONCURRENTLY idx_deals_won_organization 
    ON deals(organization_id) 
    WHERE deleted_at IS NULL AND stage = 'closed_won';
```

**Expected Performance:**
- Pipeline queries: <25ms
- Value-based filtering: <20ms
- Revenue calculations: <15ms
- Owner dashboards: <20ms

#### Search and Analytics Indexes

```sql
-- Deal search functionality
CREATE INDEX CONCURRENTLY idx_deals_full_text_search 
    ON deals USING GIN(to_tsvector('english', unaccent(title) || ' ' || unaccent(COALESCE(description, ''))));

-- Deal source tracking
CREATE INDEX CONCURRENTLY idx_deals_source_created 
    ON deals(source, created_at DESC) 
    WHERE deleted_at IS NULL;
```

### Activities Table Indexes

#### Time-Based Query Indexes

```sql
-- Activity timeline queries
CREATE INDEX CONCURRENTLY idx_activities_entity_type_created 
    ON activities(entity_type, created_at DESC) 
    WHERE deleted_at IS NULL;

-- User activity feeds
CREATE INDEX CONCURRENTLY idx_activities_user_type_created 
    ON activities(user_id, entity_type, created_at DESC) 
    WHERE deleted_at IS NULL;

-- Organization activity dashboards
CREATE INDEX CONCURRENTLY idx_activities_org_type_created 
    ON activities(organization_id, entity_type, created_at DESC) 
    WHERE deleted_at IS NULL;

-- Recent activity optimization
CREATE INDEX CONCURRENTLY idx_activities_recent 
    ON activities(created_at DESC) 
    WHERE deleted_at IS NULL AND created_at >= CURRENT_DATE - INTERVAL '30 days';
```

**Expected Performance:**
- Timeline queries: <15ms
- User activity: <10ms
- Organization dashboards: <20ms
- Recent activity: <5ms

#### JSONB and Metadata Indexes

```sql
-- Activity data queries
CREATE INDEX CONCURRENTLY idx_activities_data_gin 
    ON activities USING GIN(data);

CREATE INDEX CONCURRENTLY idx_activities_data_contains 
    ON activities USING GIN(data jsonb_path_ops);
```

### Contacts Table Indexes

```sql
-- Contact management queries
CREATE INDEX CONCURRENTLY idx_contacts_org_type 
    ON contacts(organization_id, type) 
    WHERE deleted_at IS NULL;

-- Contact search functionality
CREATE INDEX CONCURRENTLY idx_contacts_full_text_search 
    ON contacts USING GIN(to_tsvector('english', unaccent(name) || ' ' || unaccent(COALESCE(email, '')) || ' ' || unaccent(COALESCE(phone, ''))));

-- Company-based queries
CREATE INDEX CONCURRENTLY idx_contacts_company_name 
    ON contacts(company_name, LOWER(name)) 
    WHERE deleted_at IS NULL;
```

### Users Table Indexes

```sql
-- User management queries
CREATE INDEX CONCURRENTLY idx_users_org_status 
    ON users(organization_id, status) 
    WHERE deleted_at IS NULL;

-- Authentication and session management
CREATE INDEX CONCURRENTLY idx_users_lower_email 
    ON users(LOWER(email)) 
    WHERE deleted_at IS NULL;

-- Activity tracking
CREATE INDEX CONCURRENTLY idx_users_last_login 
    ON users(last_login_at DESC) 
    WHERE deleted_at IS NULL;
```

## Index Maintenance Strategy

### Automated Index Maintenance

```sql
-- Function to identify unused indexes
CREATE OR REPLACE FUNCTION find_unused_indexes()
RETURNS TABLE (
    schemaname TEXT,
    tablename TEXT,
    indexname TEXT,
    index_size TEXT
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        ui.schemaname,
        ui.tablename,
        ui.indexname,
        pg_size_pretty(pg_relation_size(ui.indexrelid)) as index_size
    FROM pg_stat_user_indexes ui
    WHERE ui.idx_scan = 0
    AND ui.indexname NOT LIKE '%_pkey'
    AND ui.schemaname = 'public'
    ORDER BY pg_relation_size(ui.indexrelid) DESC;
END;
$$ LANGUAGE plpgsql;
```

### Index Health Monitoring

```sql
-- Monitor index efficiency
SELECT 
    schemaname,
    tablename,
    indexname,
    idx_scan,
    idx_tup_read,
    idx_tup_fetch,
    ROUND(idx_tup_read::numeric / GREATEST(idx_scan, 1), 2) as avg_tuples_per_scan,
    CASE 
        WHEN idx_scan = 0 THEN 'NEVER_USED'
        WHEN idx_scan < 100 THEN 'RARELY_USED'
        WHEN idx_scan < 1000 THEN 'OCCASIONALLY_USED'
        ELSE 'REGULARLY_USED'
    END as usage_category
FROM pg_stat_user_indexes
WHERE schemaname = 'public'
ORDER BY idx_scan DESC;
```

### Index Bloat Detection

```sql
-- Detect bloated indexes
SELECT 
    schemaname,
    tablename,
    indexname,
    pg_size_pretty(pg_relation_size(schemaname||'.'||indexname)) as index_size,
    pg_size_pretty(pg_total_relation_size(schemaname||'.'||tablename)) as table_size,
    ROUND(
        (pg_relation_size(schemaname||'.'||indexname)::numeric / 
         pg_total_relation_size(schemaname||'.'||tablename)::numeric) * 100, 2
    ) as index_size_percentage
FROM pg_stat_user_indexes 
WHERE schemaname = 'public'
AND pg_relation_size(schemaname||'.'||indexname) > 10 * 1024 * 1024  -- 10MB+
ORDER BY pg_relation_size(schemaname||'.'||indexname) DESC;
```

## Index Creation Guidelines

### When to Create Indexes

1. **Query Pattern Analysis**: Create indexes for the most frequent query patterns
2. **Performance Testing**: Verify index effectiveness with EXPLAIN ANALYZE
3. **Maintenance Overhead**: Balance query performance with index maintenance costs

### Index Creation Best Practices

```sql
-- ✅ Always use CONCURRENTLY in production
CREATE INDEX CONCURRENTLY idx_example ON table_name(columns);

-- ✅ Use WHERE clauses for partial indexes
CREATE INDEX CONCURRENTLY idx_active_records ON table_name(created_at) 
WHERE deleted_at IS NULL;

-- ✅ Consider column order based on query patterns
CREATE INDEX CONCURRENTLY idx_optimized_query 
ON table_name(high_cardinality_col, medium_cardinality_col, low_cardinality_col);

-- ✅ Use appropriate index types
CREATE INDEX CONCURRENTLY idx_full_text_search 
ON table_name USING GIN(to_tsvector('english', searchable_column));
```

### Index Optimization Checklist

- [ ] Index covers the most common query patterns
- [ ] Column order optimized for filtering patterns
- [ ] Partial indexes used for filtered queries
- [ ] Full-text indexes for search functionality
- [ ] Unused indexes identified and removed
- [ ] Index bloat within acceptable limits (<20%)
- [ ] Query plans show index usage
- [ ] Performance meets SLA requirements

## Performance Expectations

### Query Performance Targets

| Query Type | Index Used | Expected Response Time | Cache Hit Rate |
|------------|------------|----------------------|----------------|
| Lead listing | idx_leads_org_status_created | <20ms | >95% |
| Lead search | idx_leads_full_text_search | <30ms | >90% |
| Deal pipeline | idx_deals_org_stage_created | <25ms | >92% |
| Activity timeline | idx_activities_entity_type_created | <15ms | >98% |
| User dashboard | idx_users_org_status | <10ms | >95% |

### Index Maintenance Impact

| Operation | Impact on Performance |
|-----------|---------------------|
| CREATE INDEX CONCURRENTLY | Minimal (non-blocking) |
| CREATE INDEX | Brief lock (1-5 seconds) |
| REINDEX | Temporary performance impact (30-120 seconds) |
| VACUUM ANALYZE | Minimal background impact |

## Monitoring and Alerting

### Key Metrics to Monitor

1. **Index Usage Efficiency**
   - Target: >95% of queries use indexes
   - Alert: <90% sustained for 5 minutes

2. **Index Size Growth**
   - Target: <20% bloat
   - Alert: >30% bloat detected

3. **Query Performance Impact**
   - Target: All indexed queries <50ms
   - Alert: Any query >100ms for 2 minutes

### Automated Alerts

```sql
-- Performance degradation alert
SELECT 
    current_timestamp as alert_time,
    'Index Performance Issue' as alert_type,
    COUNT(*) as affected_queries
FROM pg_stat_statements
WHERE mean_time > 100  -- Queries averaging >100ms
AND dbid = (SELECT oid FROM pg_database WHERE datname = current_database());
```

## Advanced Indexing Techniques

### Expression Indexes

```sql
-- Case-insensitive search
CREATE INDEX CONCURRENTLY idx_leads_lower_email 
ON leads(LOWER(email)) WHERE deleted_at IS NULL;

-- Computed values
CREATE INDEX CONCURRENTLY idx_deals_win_probability 
ON deals((value * probability / 100)) 
WHERE stage NOT IN ('closed_won', 'closed_lost');
```

### Multi-Column Index Optimization

```sql
-- Analyze column cardinality for optimal ordering
SELECT 
    column_name,
    n_distinct,
    correlation,
    most_common_vals
FROM pg_stats
WHERE tablename = 'leads'
AND schemaname = 'public'
ORDER BY n_distinct DESC;

-- Create index with most selective column first
CREATE INDEX CONCURRENTLY idx_leads_optimized 
ON leads(organization_id, status, owner_id, created_at DESC);
```

### Conditional Indexes for Performance

```sql
-- Index only active records
CREATE INDEX CONCURRENTLY idx_leads_active_only 
ON leads(status, created_at DESC) 
WHERE deleted_at IS NULL;

-- Index high-value deals
CREATE INDEX CONCURRENTLY idx_deals_high_value 
ON deals(stage, value DESC) 
WHERE value >= 10000;
```

## Troubleshooting Common Index Issues

### Slow Queries Despite Indexes

1. **Check Index Usage**: Verify query plan shows index scan
2. **Column Statistics**: Run ANALYZE to update statistics
3. **Index Bloat**: Check for bloated indexes requiring REINDEX
4. **Query Pattern Mismatch**: Verify WHERE clause matches index structure

### Index Not Being Used

```sql
-- Common reasons and solutions:
-- 1. Function on indexed column
-- ❌ WHERE LOWER(name) = 'john'
-- ✅ WHERE name = LOWER('john')

-- 2. Leading wildcard
-- ❌ WHERE name LIKE '%john%'
-- ✅ WHERE name LIKE 'john%'

-- 3. Data type mismatch
-- ❌ WHERE created_at = '2025-01-01' (text)
-- ✅ WHERE created_at = '2025-01-01'::date
```

### Index Maintenance Best Practices

```sql
-- Regular maintenance schedule:
-- Daily: ANALYZE on frequently updated tables
-- Weekly: Check for unused indexes
-- Monthly: REINDEX bloated indexes
-- Quarterly: Review index effectiveness

-- Automated maintenance script:
SELECT perform_index_maintenance(NULL, 20.0);  -- 20% bloat threshold
```

## Future Indexing Considerations

### Scaling Preparation

1. **Shard-Aware Indexes**: Design indexes that work with sharding
2. **Read Replica Optimization**: Indexes optimized for read-heavy workloads
3. **Archive Strategy**: Different index strategies for hot vs. cold data

### Performance Evolution

- **Monitoring Trends**: Track index usage over time
- **Query Pattern Changes**: Adapt indexes as application evolves
- **Technology Updates**: Leverage new PostgreSQL indexing features

---

*Last Updated: 2026-01-22*
*Version: 1.0*