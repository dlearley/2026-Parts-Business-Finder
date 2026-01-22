# Troubleshooting Slow Queries Guide

**Document Version**: 1.0
**Last Updated**: 2025-01-22
**Owner**: DBA & Development Teams
**Severity**: P2-P3 (Performance Degradation)

---

## Overview

This guide provides systematic procedures for identifying, analyzing, and resolving slow query performance issues in the 2026 Parts Business Finder PostgreSQL database.

## Symptoms

- API response times > 500ms (p95)
- Database CPU utilization > 70%
- Connection pool exhaustion
- User reports of slow loading pages
- Monitoring alerts for query duration
- High IO wait times

## Initial Assessment

### 1. Identify Slow Queries

```bash
# Connect to PostgreSQL primary
kubectl exec -it postgres-primary-0 -n parts-finder -- \
  psql -U postgres -d partsfinder

# View currently running queries
SELECT 
  pid,
  now() - query_start as duration,
  state,
  left(query, 100) as query_snippet,
  wait_event_type,
  wait_event
FROM pg_stat_activity
WHERE state = 'active'
AND query_start < now() - interval '1 second'
ORDER BY query_start;

-- Find queries running longer than 5 seconds
SELECT 
  pid,
  now() - query_start as duration,
  left(query, 150) as query,
  wait_event_type,
  wait_event,
  backend_start,
  client_addr
FROM pg_stat_activity
WHERE now() - query_start > interval '5 seconds'
AND query NOT LIKE '%pg_stat_activity%'
ORDER BY duration DESC;
```

### 2. Check pg_stat_statements for Historical Slow Queries

```sql
-- Top queries by total time
SELECT 
  query,
  calls,
  total_exec_time::decimal(10,2) as total_time_ms,
  mean_exec_time::decimal(10,2) as mean_time_ms,
  stddev_exec_time::decimal(10,2) as stddev_ms,
  rows,
  100.0 * shared_blks_hit / nullif(shared_blks_hit + shared_blks_read, 0) AS hit_percent
FROM pg_stat_statements
WHERE query NOT LIKE '%pg_stat_statements%'
ORDER BY mean_exec_time DESC
LIMIT 20;

-- Queries with high standard deviation (unpredictable performance)
SELECT 
  left(query, 100) as query,
  calls,
  mean_exec_time::decimal(10,2) as mean_ms,
  stddev_exec_time::decimal(10,2) as stddev_ms,
  (stddev_exec_time / nullif(mean_exec_time, 0)) as variability_ratio
FROM pg_stat_statements
WHERE calls > 100
ORDER BY variability_ratio DESC
LIMIT 10;
```

### 3. Analyze EXPLAIN Plans

```sql
-- Get EXPLAIN ANALYZE for specific slow query
EXPLAIN (ANALYZE, BUFFERS, FORMAT YAML)
SELECT 
  l.*,
  d.dealer_name,
  d.email as dealer_email
FROM leads l
LEFT JOIN dealers d ON l.assigned_to = d.id
WHERE l.status = 'new'
AND l.created_at > NOW() - interval '7 days'
ORDER BY l.score DESC, l.created_at DESC
LIMIT 100;

-- Alternative: JSON format for programmatic analysis
EXPLAIN (ANALYZE, VERBOSE, BUFFERS, FORMAT JSON)
SELECT COUNT(*)
FROM leads
WHERE created_at BETWEEN '2025-01-01' AND '2025-01-31'
AND status IN ('new', 'contacted');
```

## Common Query Patterns & Solutions

### 1. Missing Index on WHERE Clause

**Symptoms**:
- Seq Scan on large table
- High IO usage
- Slow when filtering by specific columns

**Diagnosis**:
```sql
-- Check for sequential scans on large tables
SELECT 
  schemaname,
  tablename,
  seq_scan,
  idx_scan,
  seq_scan::float / NULLIF(seq_scan + idx_scan, 0) as table_scan_ratio,
  pg_size_pretty(pg_relation_size(schemaname||'.'||tablename)) as table_size
FROM pg_stat_user_tables
WHERE seq_scan > 1000
ORDER BY seq_scan DESC
LIMIT 10;

-- Check specific query
EXPLAIN ANALYZE
SELECT * FROM leads WHERE email = 'user@example.com';
-- If you see "Seq Scan on leads", index is missing
```

**Solution**:
```sql
-- Create index on frequently filtered columns
CREATE INDEX idx_leads_email ON leads(email);
CREATE INDEX idx_leads_status ON leads(status);
CREATE INDEX idx_leads_created_at ON leads(created_at DESC);
CREATE INDEX idx_leads_score ON leads(score DESC) WHERE status = 'new';

-- Composite index for common filter combinations
CREATE INDEX idx_leads_status_created_at ON leads(status, created_at DESC);

-- Partial index for specific query patterns
CREATE INDEX idx_high_value_leads ON leads(status, score DESC) 
WHERE status = 'new' AND score > 0.8;

-- Index with INCLUDE for covering indexes (PostgreSQL 11+)
CREATE INDEX idx_leads_search ON leads(email) 
INCLUDE (first_name, last_name, company, status);
```

**Verification**:
```sql
-- Verify index creation and size
\di leads_* -- List all indexes on leads table

SELECT 
  indexname,
  pg_size_pretty(pg_relation_size(indexrelid)) as index_size
FROM pg_indexes
WHERE tablename = 'leads'
ORDER BY pg_relation_size(indexrelid) DESC;

-- Check if query now uses index
EXPLAIN ANALYZE
SELECT * FROM leads WHERE email = 'user@example.com';
-- Should show "Index Scan" instead of "Seq Scan"
```

**Rollback**:
```sql
-- If index causes write slowdown, drop it
DROP INDEX idx_leads_email;
DROP INDEX idx_leads_status_created_at;
```

---

### 2. N+1 Query Problem

**Symptoms**:
- Many small queries in logs
- Linear increase in query count with result set size
- ORM-generated queries

**Diagnosis**:
```sql
-- Look for patterns in pg_stat_statements
SELECT 
  left(query, 100) as query_pattern,
  calls,
  mean_exec_time::decimal(10,2) as mean_time
FROM pg_stat_statements
WHERE query LIKE '%WHERE id = %'
ORDER BY calls DESC
LIMIT 10;
-- If you see same query pattern with thousands of calls = N+1 problem
```

**Solutions**:

```javascript
// Before: N+1 Problem
const leads = await db.query('SELECT * FROM leads WHERE status = $1', ['new']);
for (const lead of leads) {
  const dealer = await db.query('SELECT * FROM dealers WHERE id = $1', [lead.assigned_to]);
  // This generates N additional queries
}

// After: Eager Loading with JOIN
const leadsWithDealers = await db.query(`
  SELECT 
    l.*,
    d.id as dealer_id,
    d.name as dealer_name,
    d.email as dealer_email
  FROM leads l
  LEFT JOIN dealers d ON l.assigned_to = d.id
  WHERE l.status = $1
`, ['new']);
// Single query with JOIN
```

```sql
-- Batch loading alternative
-- Instead of N queries: SELECT * FROM dealers WHERE id IN (...)
WITH lead_batch AS (
  SELECT * FROM leads WHERE status = 'new' LIMIT 100
)
SELECT l.*, d.*
FROM lead_batch l
LEFT JOIN dealers d ON l.assigned_to = d.id;
```

**Verification**:
```bash
# Monitor query count reduction
# Before: 1 + N queries
# After: 1 query only

# Check pg_stat_statements for reduced calls
SELECT 
  left(query, 100),
  calls
FROM pg_stat_statements
WHERE query LIKE '%dealers WHERE id%';
-- Should show significantly fewer calls
```

---

### 3. Missing Composite Index for JOINs

**Symptoms**:
- Hash Join or Merge Join on large tables
- Slow queries with multiple JOINs
- High temporary file usage

**Diagnosis**:
```sql
EXPLAIN ANALYZE
SELECT 
  l.*,
  d.name as dealer_name,
  p.name as product_name
FROM leads l
LEFT JOIN dealers d ON l.assigned_to = d.id
LEFT JOIN products p ON l.part_number = p.part_number
WHERE l.status = 'new'
AND d.region = 'west'
ORDER BY l.created_at DESC;

-- Check for temporary file usage
SELECT 
  temp_files,
  temp_bytes::float / 1024 / 1024 as temp_mb
FROM pg_stat_database
WHERE datname = 'partsfinder';
```

**Solution**:
```sql
-- Composite index for join + filter combination
CREATE INDEX idx_leads_assigned_status_created ON leads(assigned_to, status, created_at DESC);

-- Covering index for specific query pattern
CREATE INDEX idx_dealers_region_id ON dealers(region, id);

-- Multi-column index for ORDER BY optimization
CREATE INDEX idx_leads_status_created_desc ON leads(status, created_at DESC);

-- Expression index for computed values
CREATE INDEX idx_lower_email ON leads(lower(email));

-- Unique indexes for relationship tables to speed up joins
CREATE UNIQUE INDEX idx_unique_dealer_product ON dealer_products(dealer_id, part_number);
```

**Verification**:
```sql
EXPLAIN ANALYZE
-- Should show "Index Scan" instead of "Seq Scan"
-- Should show "Index Only Scan" if using covering index
-- Should eliminate temporary files
```

---

### 4. Query Plan Caching Issues

**Symptoms**:
- Query sometimes fast, sometimes slow
- Parameter-sensitive performance
- Wrong index chosen occasionally

**Diagnosis**:
```sql
-- Check for plan jitter
SELECT 
  query,
  calls,
  min_exec_time::decimal(10,2) as min_ms,
  mean_exec_time::decimal(10,2) as mean_ms,
  max_exec_time::decimal(10,2) as max_ms
FROM pg_stat_statements
WHERE calls > 100
ORDER BY (max_exec_time - min_exec_time) DESC
LIMIT 10;

-- High variance indicates plan instability
```

**Solutions**:
```javascript
// Use prepared statements with specific parameter types
const query = `
  SELECT * FROM leads 
  WHERE status = $1 
  AND created_at > $2
`;

// Instead of string concatenation (vulnerable to SQL injection)
// Use parameterized queries
await db.query(query, ['new', sevenDaysAgo]);
```

```sql
-- Use plan hints for problematic queries
-- PostgreSQL doesn't have built-in hints, but you can:

-- 1. Use OFFSET 0 to force plan stability
SELECT * FROM leads 
WHERE status = $1 
OFFSET 0;  -- Prevents certain optimizations

-- 2. Use CTEs to materialize intermediate results
WITH filtered_leads AS MATERIALIZED (
  SELECT * FROM leads WHERE status = 'new'
)
SELECT * FROM filtered_leads l
JOIN dealers d ON l.assigned_to = d.id;

-- 3. Use plan hints extension (if installed)
-- CREATE EXTENSION pg_hint_plan;
```

---

### 5. Pagination Performance Issues

**Symptoms**:
- `LIMIT 10 OFFSET 10000` is slow
- Deep pagination gets progressively slower
- High temporary file usage

**Diagnosis**:
```sql
EXPLAIN ANALYZE
SELECT * FROM leads 
WHERE status = 'new' 
ORDER BY created_at DESC 
LIMIT 10 OFFSET 10000;
-- Shows high row count and slow execution
```

**Solutions**:

```sql
-- Keyset pagination (cursor-based)
-- Instead of: LIMIT 10 OFFSET 10000
-- Use: WHERE created_at < last_seen_created_at

-- Efficient pagination query
SELECT * FROM leads 
WHERE status = 'new' 
AND created_at < '2025-01-10 10:00:00'  -- Last seen timestamp
ORDER BY created_at DESC 
LIMIT 10;

-- Create index to support cursor pagination
CREATE INDEX idx_leads_status_created_desc ON leads(status, created_at DESC);

-- For bidirectional pagination, include both ASC/DESC
CREATE INDEX idx_leads_status_created_asc ON leads(status, created_at ASC);
```

```javascript
// API cursor-based pagination
app.get('/api/leads', async (req, res) => {
  const { limit = 10, cursor } = req.query;
  
  // Use cursor (timestamp) instead of offset
  const query = `
    SELECT * FROM leads 
    WHERE created_at < $1
    ORDER BY created_at DESC 
    LIMIT $2
  `;
  
  const leads = await db.query(query, [cursor || new Date(), limit]);
  
  // Return next cursor
  const nextCursor = leads[leads.length - 1]?.created_at;
  
  res.json({
    leads,
    nextCursor,
    hasMore: leads.length === limit
  });
});
```

---

### 6. Subquery Performance Issues

**Symptoms**:
- Correlated subqueries in SELECT or WHERE
- Query slow even with indexes
- High execution count for subquery

**Diagnosis**:
```sql
EXPLAIN ANALYZE
SELECT 
  l.*,
  (SELECT COUNT(*) FROM deals d WHERE d.lead_id = l.id) as deal_count
FROM leads l
WHERE l.status = 'new';
-- Shows subquery executed for each row
```

**Solutions**:
```sql
-- Replace correlated subquery with JOIN
SELECT 
  l.*,
  d.deal_count
FROM leads l
LEFT JOIN (
  SELECT lead_id, COUNT(*) as deal_count
  FROM deals 
  GROUP BY lead_id
) d ON l.id = d.lead_id
WHERE l.status = 'new';

-- Or use window function for performance
SELECT 
  l.*,
  COUNT(d.id) OVER (PARTITION BY l.id) as deal_count
FROM leads l
LEFT JOIN deals d ON l.id = d.lead_id
WHERE l.status = 'new'
GROUP BY l.id;
```

---

## Emergency Mitigation

### Quick Fixes While Investigating Root Cause

#### 1. Kill Long-Running Queries
```sql
-- Identify and terminate queries running > 30 seconds
SELECT pg_terminate_backend(pid)
FROM pg_stat_activity
WHERE now() - query_start > interval '30 seconds'
AND query NOT LIKE '%pg_stat_activity%'
AND pid != pg_backend_pid();
```

#### 2. Enable Query Timeout
```sql
-- Set statement timeout for application user
ALTER ROLE app_user SET statement_timeout = '30s';
```

#### 3. Increase Connection Pool Temporarily
```bash
# Update connection pool size
kubectl patch configmap db-config -n parts-finder --patch '{"data":{"pool_size":"100"}}'
kubectl rollout restart deployment -n parts-finder -l tier=api
```

#### 4. Scale Database Instantly
```bash
# Emergency vertical scaling
aws rds modify-db-instance \
  --db-instance-identifier partsfinder-primary \
  --db-instance-class db.r6g.4xlarge \
  --apply-immediately
```

---

## Prevention

### Ongoing Slow Query Prevention

1. **Query Review Process**
   - All new queries reviewed by DBA
   - EXPLAIN ANALYZE for complex queries
   - Load testing before production

2. **Automated Monitoring**
   ```sql
   -- Set up alerts for slow queries
   -- Integration with pg_stat_statements
   ```

3. **Performance Budgets**
   - Set p95 query time < 100ms target
   - Alert when exceeded
   - Investigate and optimize

4. **Index Performance Review**
   - Monthly review of unused indexes
   - Quarterly review of missing indexes
   - Automated suggestions via AWSLabs tools

5. **Query Optimization Training**
   - Team training on EXPLAIN ANALYZE
   - Best practices documentation
   - Code review guidelines

---

## Tools & Queries

### Useful Diagnostic Queries Repository

```bash
# Save as slow-query-diagnostics.sql

-- Slow Query Log Analysis
SELECT 
  substring(query from 1 for 100) as query,
  calls,
  total_time,
  mean_time,
  stddev_time,
  rows,
  100.0 * shared_blks_hit / nullif(shared_blks_hit + shared_blks_read, 0) AS hit_percent
FROM pg_stat_statements
ORDER BY total_time DESC
LIMIT 20;

-- Table with indexes but still doing seq scans
SELECT 
  schemaname,
  tablename,
  seq_scan,
  idx_scan,
  seq_scan::float / nullif(seq_scan + idx_scan, 0) as table_scan_ratio
FROM pg_stat_user_tables
WHERE seq_scan > 1000
ORDER BY seq_scan DESC;

-- Queries that cause temp files
SELECT 
  userid::regrole,
  dbid,
  query,
  calls,
  temp_blks_read,
  temp_blks_written
FROM pg_stat_statements
WHERE temp_blks_written > 0
ORDER BY temp_blks_written DESC;
```

Save and execute:
```bash
kubectl exec -it postgres-primary-0 -n parts-finder -- \
  psql -U postgres -d partsfinder < slow-query-diagnostics.sql
```

---

## When to Escalate

### P1 Incident (Immediate)
- Database completely unresponsive
- All queries timing out
- Connection pool exhausted (> 95%)
- CPU 100% sustained > 5 minutes

### P2 Incident (30 minutes)
- p95 query time > 1000ms
- Multiple critical features affected
- User complaints widespread
- Simple queries suddenly slow

### P3 Investigation (24 hours)
- Gradual performance degradation
- Specific features slower than baseline
- Query optimization opportunities identified
- Preventive measures to implement

---

## Reference Documentation

- [Official PostgreSQL EXPLAIN Docs](https://www.postgresql.org/docs/current/sql-explain.html)
- [PostgreSQL Performance Tuning](https://www.postgresql.org/docs/current/performance-tips.html)
- [AWS RDS PostgreSQL Best Practices](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/CHAP_BestPractices.html)
- [pg_stat_statements Documentation](https://www.postgresql.org/docs/current/pgstatstatements.html)

---

## Change Log

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0 | 2025-01-22 | DBA Team | Initial guide creation |