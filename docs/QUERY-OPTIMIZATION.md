# Query Optimization Guide - 2026 Parts Business Finder

## Overview

This guide covers query optimization best practices and patterns for the 2026 Parts Business Finder platform. All queries are designed to achieve sub-100ms response times and should follow these guidelines.

## Core Principles

### 1. Index-First Approach

Always design queries to leverage existing indexes. Before writing a query, identify which indexes should be used.

```sql
-- ❌ Bad: Not leveraging indexes
SELECT * FROM leads 
WHERE LOWER(email) = 'john@example.com';

-- ✅ Good: Using functional index
SELECT * FROM leads 
WHERE email = LOWER('john@example.com') 
USING INDEX idx_leads_lower_email;
```

### 2. Limit Early and Often

Use WHERE clauses and LIMIT to reduce the result set as early as possible.

```sql
-- ❌ Bad: Retrieving all data
SELECT * FROM leads l
JOIN deals d ON l.id = d.lead_id
JOIN activities a ON d.id = a.entity_id;

-- ✅ Good: Filter early with indexes
SELECT l.id, l.name, l.email, d.title
FROM leads l
JOIN deals d ON l.id = d.lead_id
WHERE l.status = 'active'  -- Uses idx_leads_status_created
AND l.created_at >= CURRENT_DATE - INTERVAL '30 days'  -- Uses index
LIMIT 50;
```

### 3. Avoid SELECT *

Only select the columns you actually need to reduce I/O and improve index usage.

```sql
-- ❌ Bad: Selecting all columns
SELECT * FROM leads WHERE id = $1;

-- ✅ Good: Select specific columns
SELECT id, name, email, status, created_at 
FROM leads WHERE id = $1;
```

## Query Patterns

### Lead Management Queries

#### Optimized Lead Listing

```sql
-- Use the optimized lead listing query from queries.sql
-- This query includes proper indexing and pagination
WITH lead_metrics AS (
  SELECT 
    l.id,
    l.name,
    l.email,
    l.phone,
    l.status,
    l.created_at,
    o.name as organization_name,
    u.full_name as owner_name,
    COUNT(DISTINCT a.id) as activity_count,
    MAX(a.created_at) as last_activity_at
  FROM leads l
  LEFT JOIN organizations o ON l.organization_id = o.id
  LEFT JOIN users u ON l.owner_id = u.id
  LEFT JOIN activities a ON a.entity_id = l.id AND a.entity_type = 'lead'
  WHERE 
    l.deleted_at IS NULL
    AND ($1::UUID IS NULL OR l.organization_id = $1)
    AND ($2::text IS NULL OR l.status = $2)
  GROUP BY l.id, o.name, u.full_name
)
SELECT *
FROM lead_metrics
ORDER BY created_at DESC
LIMIT $3 OFFSET $4;
```

#### Lead Search with Full-Text Search

```sql
-- Use the global search function for search functionality
SELECT * FROM global_search(
  'john smith',
  $1,  -- org_id
  ARRAY['lead', 'deal'],
  50   -- limit
);
```

### Deal Management Queries

#### Optimized Deal Pipeline

```sql
-- Use the optimized deal pipeline query
-- Pre-calculates metrics to avoid N+1 queries
WITH deal_metrics AS (
  SELECT 
    d.id,
    d.title,
    d.value,
    d.stage,
    o.name as organization_name,
    u.full_name as owner_name,
    COUNT(a.id) as activity_count,
    MAX(a.created_at) as last_activity
  FROM deals d
  LEFT JOIN organizations o ON d.organization_id = o.id
  LEFT JOIN users u ON d.owner_id = u.id
  LEFT JOIN activities a ON a.entity_id = d.id AND a.entity_type = 'deal'
  WHERE 
    d.deleted_at IS NULL
    AND d.organization_id = $1
  GROUP BY d.id, o.name, u.full_name
)
SELECT *
FROM deal_metrics
ORDER BY created_at DESC;
```

### Activity Queries

#### Optimized Activity Timeline

```sql
-- Use cursor-based pagination for activities
WITH filtered_activities AS (
  SELECT 
    a.id,
    a.entity_id,
    a.entity_type,
    a.action,
    a.description,
    a.created_at,
    u.full_name as user_name
  FROM activities a
  LEFT JOIN users u ON a.user_id = u.id
  WHERE 
    a.deleted_at IS NULL
    AND a.organization_id = $1
    AND a.created_at < $2  -- cursor
  ORDER BY a.created_at DESC
  LIMIT 50
)
SELECT *
FROM filtered_activities
ORDER BY created_at DESC;
```

## Common Anti-Patterns to Avoid

### 1. N+1 Query Problem

```sql
-- ❌ Bad: N+1 queries
-- In application code:
-- for each lead in leads:
--   SELECT * FROM activities WHERE entity_id = lead.id

-- ✅ Good: Single query with joins
SELECT 
  l.id,
  l.name,
  a.id as activity_id,
  a.action,
  a.created_at
FROM leads l
LEFT JOIN activities a ON a.entity_id = l.id
WHERE l.organization_id = $1
ORDER BY l.created_at DESC, a.created_at DESC;
```

### 2. Full Table Scans

```sql
-- ❌ Bad: Full table scan
SELECT * FROM leads 
WHERE created_at::date = CURRENT_DATE;

-- ✅ Good: Using index
SELECT * FROM leads 
WHERE created_at >= CURRENT_DATE 
AND created_at < CURRENT_DATE + INTERVAL '1 day';
```

### 3. Inefficient LIKE Patterns

```sql
-- ❌ Bad: Leading wildcard prevents index usage
SELECT * FROM leads WHERE email LIKE '%@example.com';

-- ✅ Good: Full-text search or proper indexing
SELECT * FROM leads 
WHERE email LIKE 'user@%example.com';
-- Or use full-text search:
SELECT * FROM leads 
WHERE to_tsvector('english', email) 
@@ plainto_tsquery('example.com');
```

### 4. Cartesian Products

```sql
-- ❌ Bad: Cartesian product
SELECT l.*, d.* 
FROM leads l, deals d 
WHERE l.organization_id = $1;

-- ✅ Good: Explicit join with conditions
SELECT l.*, d.* 
FROM leads l
INNER JOIN deals d ON l.id = d.lead_id
WHERE l.organization_id = $1;
```

## Performance Optimization Techniques

### 1. Use CTEs Wisely

CTEs (Common Table Expressions) can improve readability but may not always optimize well.

```sql
-- ✅ Good: CTE for complex calculations
WITH monthly_stats AS (
  SELECT 
    DATE_TRUNC('month', created_at) as month,
    COUNT(*) as lead_count,
    COUNT(CASE WHEN status = 'converted' THEN 1 END) as converted_count
  FROM leads
  WHERE organization_id = $1
  GROUP BY DATE_TRUNC('month', created_at)
)
SELECT 
  month,
  lead_count,
  converted_count,
  (converted_count::float / lead_count::float) * 100 as conversion_rate
FROM monthly_stats
ORDER BY month;
```

### 2. Window Functions for Aggregations

```sql
-- ✅ Good: Window function for rankings
SELECT 
  l.*,
  ROW_NUMBER() OVER (PARTITION BY l.owner_id ORDER BY l.created_at DESC) as rank_in_user
FROM leads l
WHERE l.owner_id = $1;
```

### 3. Lateral Joins for Complex Queries

```sql
-- ✅ Good: Lateral join for related data
SELECT 
  l.*,
  latest_deal.value as latest_deal_value,
  latest_deal.stage as latest_deal_stage
FROM leads l
CROSS JOIN LATERAL (
  SELECT d.value, d.stage
  FROM deals d
  WHERE d.lead_id = l.id
  ORDER BY d.created_at DESC
  LIMIT 1
) latest_deal;
```

## Query Plan Analysis

### Using EXPLAIN ANALYZE

Always analyze query plans before deploying to production:

```sql
-- Analyze query plan
EXPLAIN ANALYZE
SELECT l.*, o.name as org_name
FROM leads l
JOIN organizations o ON l.organization_id = o.id
WHERE l.status = 'active'
AND l.created_at >= CURRENT_DATE - INTERVAL '30 days';

-- Look for:
-- 1. Sequential scans (Seq Scan) - should be avoided
-- 2. Index scans (Index Scan) - desired
-- 3. Nested loops - may indicate missing indexes
-- 4. Hash joins - generally good for large datasets
```

### Identifying Issues

Common issues to look for in query plans:

1. **Sequential Scans on Large Tables**: Add appropriate indexes
2. **Nested Loop Joins**: Consider different join strategies or indexes
3. **Materialized Views**: Use for complex aggregations
4. **High Cost Operations**: Look for alternative query structures

## Index Selection Guidelines

### 1. Column Order Matters

```sql
-- ✅ Good: Most selective column first
CREATE INDEX idx_leads_org_status ON leads(organization_id, status);

-- Consider query patterns:
-- WHERE organization_id = ? AND status = ?  -- Best
-- WHERE organization_id = ?                -- Uses index
-- WHERE status = ?                         -- Not optimal
```

### 2. Partial Indexes for Specific Conditions

```sql
-- ✅ Good: Partial index for active leads only
CREATE INDEX idx_leads_active ON leads(id) 
WHERE deleted_at IS NULL AND status = 'active';
```

### 3. Expression Indexes

```sql
-- ✅ Good: Index on expression
CREATE INDEX idx_leads_lower_email ON leads(LOWER(email));
```

## Performance Monitoring

### Query Performance Tracking

```sql
-- Check slow queries
SELECT 
  query,
  calls,
  mean_time,
  total_time,
  rows
FROM pg_stat_statements
WHERE mean_time > 50  -- Queries averaging >50ms
ORDER BY mean_time DESC
LIMIT 20;

-- Check queries with high I/O
SELECT 
  query,
  calls,
  shared_blks_read,
  shared_blks_hit
FROM pg_stat_statements
WHERE shared_blks_read > 100
ORDER BY shared_blks_read DESC;
```

### Index Usage Analysis

```sql
-- Find unused indexes
SELECT 
  schemaname,
  tablename,
  indexname,
  pg_size_pretty(pg_relation_size(indexrelid)) as index_size
FROM pg_stat_user_indexes
WHERE idx_scan = 0
AND indexname NOT LIKE '%_pkey';

-- Find inefficient indexes
SELECT 
  schemaname,
  tablename,
  indexname,
  idx_scan,
  idx_tup_read,
  ROUND(idx_tup_read::numeric / GREATEST(idx_scan, 1), 2) as avg_tuples_per_scan
FROM pg_stat_user_indexes
WHERE idx_scan > 0
ORDER BY avg_tuples_per_scan DESC;
```

## Best Practices Summary

### ✅ Do's

1. **Always use parameterized queries** to allow plan caching
2. **Analyze query plans** before deploying new queries
3. **Use appropriate indexes** based on query patterns
4. **Implement pagination** for large result sets
5. **Use appropriate data types** to enable index usage
6. **Monitor query performance** regularly
7. **Use CTEs and window functions** for complex analytics
8. **Implement proper caching strategies** to reduce database load

### ❌ Don'ts

1. **Don't use SELECT *** in production queries
2. **Don't ignore query plans** - always analyze new queries
3. **Don't create unnecessary indexes** - they add overhead
4. **Don't use LIKE with leading wildcards** - prevents index usage
5. **Don't ignore slow query logs** - they indicate optimization opportunities
6. **Don't use N+1 query patterns** - always join related data
7. **Don't forget to analyze** - statistics must be current
8. **Don't use functions on indexed columns** in WHERE clauses

## Emergency Performance Issues

### Quick Diagnostics

```sql
-- Check current running queries
SELECT 
  pid,
  usename,
  application_name,
  state,
  query_start,
  state_change,
  LEFT(query, 100) as query_preview
FROM pg_stat_activity
WHERE state != 'idle'
ORDER BY query_start;

-- Kill a long-running query (emergency use only)
SELECT pg_terminate_backend(pid)
FROM pg_stat_activity
WHERE pid = <problematic_pid>;
```

### Common Performance Fixes

1. **Rebuild statistics**: `ANALYZE leads;`
2. **Vacuum bloated tables**: `VACUUM ANALYZE leads;`
3. **Reindex corrupted indexes**: `REINDEX INDEX idx_leads_status;`
4. **Check for locks**: Use the lock monitoring queries in monitoring/queries.sql

## Tools and Resources

### Essential Tools

- **pg_stat_statements**: Query performance tracking
- **EXPLAIN ANALYZE**: Query plan analysis
- **pgBadger**: Log analysis and performance reporting
- **Grafana dashboards**: Real-time performance monitoring

### Scripts and Utilities

- **analyze-slow-queries.sh**: Automated slow query analysis
- **Performance monitoring queries**: Available in database/monitoring/queries.sql

---

*Last Updated: 2026-01-22*
*Version: 1.0*