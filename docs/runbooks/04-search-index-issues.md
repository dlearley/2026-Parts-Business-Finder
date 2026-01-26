# Runbook: Search Index Issues

## Overview

This runbook provides step-by-step procedures for detecting, diagnosing, and resolving search index issues at Parts Business Finder.

---

## Detection

### Alert Conditions

**Critical Alerts (P0):**
- Search service completely down for 5 minutes
- Search index missing or corrupted
- 100% of search queries failing

**Warning Alerts (P1/P2):**
- Search error rate > 10% for 10 minutes
- Search index lag > 30 minutes
- Slow search queries (p95 > 2x baseline)
- Search results incomplete or inaccurate

### Manual Detection Indicators

- Customers unable to find parts
- Search returning zero results for known parts
- Search results showing outdated data
- Frontend showing search errors
- Support tickets about search issues

---

## Initial Assessment (5 minutes)

### Step 1: Confirm the Issue

**Check Elasticsearch cluster health:**
```bash
# Check cluster health
kubectl exec -it elasticsearch-master -- curl -s 'http://localhost:9200/_cluster/health?pretty'

# Expected output: "status": "green" or "yellow", not "red"

# Check index health
kubectl exec -it elasticsearch-master -- curl -s 'http://localhost:9200/_cat/indices?v'

# Check node health
kubectl exec -it elasticsearch-master -- curl -s 'http://localhost:9200/_cat/nodes?v'
```

### Step 2: Test Search Functionality

**Test search queries:**
```bash
# Test basic search
curl -X GET 'https://api.partsfinder.com/v1/search?q=brake'

# Test search with filters
curl -X GET 'https://api.partsfinder.com/v1/search?q=brake&category=brakes'

# Test specific part lookup
curl -X GET 'https://api.partsfinder.com/v1/parts/PART-12345'
```

### Step 3: Check Index Status

**Check index information:**
```bash
# Check index mapping
kubectl exec -it elasticsearch-master -- curl -s 'http://localhost:9200/parts/_mapping?pretty'

# Check index stats
kubectl exec -it elasticsearch-master -- curl -s 'http://localhost:9200/parts/_stats?pretty'

# Check document count
kubectl exec -it elasticsearch-master -- curl -s 'http://localhost:9200/parts/_count?pretty'

# Check index age
kubectl exec -it elasticsearch-master -- curl -s 'http://localhost:9200/parts/_settings?pretty' | grep creation_date
```

---

## Diagnosis (10-15 minutes)

### Diagnostic Flowchart

```
Search Index Issues
    │
    ├─ Cluster health red?
    │   ├─ YES → Check cluster and node status
    │   └─ NO → Check index health
    │
    ├─ Index missing or corrupted?
    │   ├─ YES → Rebuild index from database
    │   └─ NO → Check index lag
    │
    ├─ High index lag?
    │   ├─ YES → Check indexing pipeline
    │   └─ NO → Check query performance
    │
    └─ Slow queries?
        ├─ YES → Check index optimization
        └─ NO → Check application integration
```

### Common Scenarios

#### Scenario 1: Cluster Health Red

**Symptoms:**
- Cluster status is "red"
- Some or all shards unavailable
- Search queries failing

**Diagnosis:**
```bash
# Check which shards are unassigned
kubectl exec -it elasticsearch-master -- curl -s 'http://localhost:9200/_cat/shards?v&h=index,shard,prirep,state,node'

# Check unassigned shards reason
kubectl exec -it elasticsearch-master -- curl -s 'http://localhost:9200/_cluster/allocation/explain?pretty'

# Check node logs
kubectl logs -l app=elasticsearch -n production --tail=100

# Check disk space
kubectl exec -it elasticsearch-master -- df -h
```

**Common Causes:**
- Node failure or crash
- Disk space full (85%+)
- Network partition between nodes
- Corrupted shard data
- Insufficient memory (JVM heap)

#### Scenario 2: Index Missing or Corrupted

**Symptoms:**
- Search returns no results
- Index not found errors
- Document count is zero

**Diagnosis:**
```bash
# Check if index exists
kubectl exec -it elasticsearch-master -- curl -s 'http://localhost:9200/_cat/indices?v'

# Check for index errors
kubectl exec -it elasticsearch-master -- curl -s 'http://localhost:9200/parts/_recovery?active_only=true'

# Check recent indexing logs
kubectl logs -l app=search-indexer -n production --tail=100 --since=30m

# Check indexing pipeline status
kubectl get pods -l app=search-indexer -n production
```

**Common Causes:**
- Index accidentally deleted
- Index corruption
- Indexing pipeline failure
- Database connection issues during indexing
- Insufficient disk space

#### Scenario 3: High Index Lag

**Symptoms:**
- Search results outdated
- Recent parts not appearing
- Index timestamp lagging behind database

**Diagnosis:**
```bash
# Check last indexed timestamp
kubectl exec -it elasticsearch-master -- curl -s 'http://localhost:9200/parts/_search?pretty' -H 'Content-Type: application/json' -d'
{
  "size": 0,
  "aggs": {
    "max_timestamp": {
      "max": {"field": "updated_at"}
    }
  }
}
'

# Check last updated record in database
kubectl exec -it postgres-primary -- psql -c "SELECT MAX(updated_at) FROM parts;"

# Check indexer pod status
kubectl get pods -l app=search-indexer -n production

# Check indexer logs for errors
kubectl logs -l app=search-indexer -n production --since=30m | grep -i error
```

**Common Causes:**
- Indexer pod crashed or not running
- Database query slow
- High volume of changes
- Rate limiting
- Elasticsearch performance issues

#### Scenario 4: Slow Search Queries

**Symptoms:**
- Search queries taking long time
- High p95 latency
- Timeout errors

**Diagnosis:**
```bash
# Check search performance
kubectl exec -it elasticsearch-master -- curl -s 'http://localhost:9200/_nodes/stats/indices?pretty' | grep -A 5 search

# Check slow queries
kubectl exec -it elasticsearch-master -- curl -s 'http://localhost:9200/parts/_search?pretty' -H 'Content-Type: application/json' -d'
{
  "profile": true,
  "query": {"match_all": {}}
}
'

# Check index stats
kubectl exec -it elasticsearch-master -- curl -s 'http://localhost:9200/parts/_stats?pretty'

# Check JVM heap usage
kubectl exec -it elasticsearch-master -- curl -s 'http://localhost:9200/_nodes/stats/jvm?pretty'
```

**Common Causes:**
- Missing or incorrect index mappings
- Large index size
- Complex queries
- Insufficient hardware resources
- Fragmented index

---

## Mitigation Strategies

### Immediate Mitigation (0-15 minutes)

#### If Cluster Health Red

**Option 1: Restart Unhealthy Nodes**
```bash
# Check which node is unhealthy
kubectl get nodes -l app=elasticsearch -n production

# Restart elasticsearch pods
kubectl rollout restart statefulset/elasticsearch -n production

# Monitor cluster health
watch -n 10 'kubectl exec -it elasticsearch-master -- curl -s "http://localhost:9200/_cluster/health?pretty"'
```

**Option 2: Allocate Unassigned Shards**
```bash
# Force shard allocation (use with caution)
kubectl exec -it elasticsearch-master -- curl -X PUT 'http://localhost:9200/_cluster/settings' -H 'Content-Type: application/json' -d'
{
  "transient": {
    "cluster.routing.allocation.enable": "all"
  }
}'

# Reroute failed shards
kubectl exec -it elasticsearch-master -- curl -X POST 'http://localhost:9200/_cluster/reroute?retry_failed=true'
```

**Option 3: Scale Up Elasticsearch**
```bash
# Add more nodes
kubectl scale statefulset elasticsearch --replicas=5 -n production

# Monitor
kubectl get pods -l app=elasticsearch -n production -w
```

#### If Index Missing or Corrupted

**Option 1: Rebuild Index from Database**
```bash
# Create new index
kubectl exec -it elasticsearch-master -- curl -X PUT 'http://localhost:9200/parts_new?pretty'

# Set up index mapping
kubectl exec -it elasticsearch-master -- curl -X PUT 'http://localhost:9200/parts_new/_mapping?pretty' -H 'Content-Type: application/json' -d @/app/config/parts-mapping.json

# Trigger full reindex
kubectl exec -it search-indexer-xxx -- python /app/scripts/full_reindex.py

# Monitor reindex progress
kubectl exec -it elasticsearch-master -- curl -s 'http://localhost:9200/_tasks?detailed=true&actions=*reindex'

# Switch alias when complete
kubectl exec -it elasticsearch-master -- curl -X POST 'http://localhost:9200/_aliases' -H 'Content-Type: application/json' -d'
{
  "actions": [
    {"remove": {"index": "parts", "alias": "parts_search"}},
    {"add": {"index": "parts_new", "alias": "parts_search"}}
  ]
}'
```

**Option 2: Restore from Backup**
```bash
# Check available snapshots
kubectl exec -it elasticsearch-master -- curl -s 'http://localhost:9200/_snapshot/backup/_all?pretty'

# Restore index from snapshot
kubectl exec -it elasticsearch-master -- curl -X POST 'http://localhost:9200/_snapshot/backup/snapshot_1/_restore?pretty' -H 'Content-Type: application/json' -d'
{
  "indices": "parts",
  "include_global_state": false
}'

# Wait for restore to complete
kubectl exec -it elasticsearch-master -- curl -s 'http://localhost:9200/_cat/recovery?v'
```

#### If High Index Lag

**Option 1: Restart Indexer**
```bash
# Restart indexer pods
kubectl rollout restart deployment/search-indexer -n production

# Monitor logs
kubectl logs -l app=search-indexer -n production -f
```

**Option 2: Scale Up Indexer**
```bash
# Increase indexer replicas
kubectl scale deployment search-indexer --replicas=5 -n production

# Monitor
kubectl get pods -l app=search-indexer -n production
```

**Option 3: Trigger Manual Reindex**
```bash
# Trigger incremental reindex
kubectl exec -it search-indexer-xxx -- python /app/scripts/incremental_reindex.py

# Or trigger via API
curl -X POST 'https://api.partsfinder.com/admin/search/reindex' -H 'Authorization: Bearer <token>'
```

#### If Slow Search Queries

**Option 1: Optimize Index**
```bash
# Force merge index
kubectl exec -it elasticsearch-master -- curl -X POST 'http://localhost:9200/parts/_forcemerge?max_num_segments=1'

# Refresh index
kubectl exec -it elasticsearch-master -- curl -X POST 'http://localhost:9200/parts/_refresh'

# Clear cache
kubectl exec -it elasticsearch-master -- curl -X POST 'http://localhost:9200/parts/_cache/clear'
```

**Option 2: Scale Up Elasticsearch**
```bash
# Add more nodes
kubectl scale statefulset elasticsearch --replicas=5 -n production

# Increase heap size (requires pod restart)
kubectl patch statefulset elasticsearch -n production -p '{
  "spec": {
    "template": {
      "spec": {
        "containers": [{
          "name": "elasticsearch",
          "env": [{
            "name": "ES_JAVA_OPTS",
            "value": "-Xms4g -Xmx4g"
          }]
        }]
      }
    }
  }
}'
```

**Option 3: Implement Query Caching**
```bash
# Enable query cache
kubectl exec -it elasticsearch-master -- curl -X PUT 'http://localhost:9200/parts/_settings' -H 'Content-Type: application/json' -d'
{
  "index.queries.cache.enabled": true
}'

# Enable request cache
kubectl exec -it elasticsearch-master -- curl -X PUT 'http://localhost:9200/_cluster/settings' -H 'Content-Type: application/json' -d'
{
  "persistent": {
    "indices.requests.cache.enable": true
  }
}'
```

### Permanent Fix (After Incident)

1. **Root Cause Analysis:**
   - Identify why search index issues occurred
   - Document findings in RCA
   - Review indexing pipeline

2. **System Improvements:**
   - Add monitoring for index health
   - Implement automated index repair
   - Add index health alerts
   - Optimize indexing pipeline

3. **Infrastructure Improvements:**
   - Add Elasticsearch redundancy
   - Implement regular backups
   - Add auto-scaling
   - Optimize hardware resources

4. **Documentation:**
   - Update this runbook with lessons learned
   - Document index recovery procedures
   - Create troubleshooting guides

---

## Verification

### Post-Mitigation Verification

**Step 1: Verify Cluster Health**
```bash
# Check cluster health
kubectl exec -it elasticsearch-master -- curl -s 'http://localhost:9200/_cluster/health?pretty'

# Status should be "green" or "yellow"
```

**Step 2: Verify Index Health**
```bash
# Check index status
kubectl exec -it elasticsearch-master -- curl -s 'http://localhost:9200/_cat/indices?v'

# All shards should be active
```

**Step 3: Verify Search Functionality**
```bash
# Test search
curl -X GET 'https://api.partsfinder.com/v1/search?q=brake'

# Test specific part
curl -X GET 'https://api.partsfinder.com/v1/parts/PART-12345'

# Results should be returned
```

**Step 4: Verify Index Freshness**
```bash
# Compare index and database timestamps
# (Compare results from diagnosis steps)

# Lag should be < 5 minutes
```

**Step 5: Verify Performance**
```bash
# Test query performance
time curl -X GET 'https://api.partsfinder.com/v1/search?q=brake'

# Response time should be < baseline
```

---

## Escalation

### When to Escalate

**Escalate immediately if:**
- Mitigation attempts not working after 15 minutes
- Index cannot be rebuilt from database
- Data loss suspected
- No clear path to resolution

**Escalation path:**
1. Page backup on-call engineer
2. Page team lead (after 30 minutes)
3. Page Engineering Lead (after 1 hour)

---

## Related Information

**Related Runbooks:**
- [Database Performance Issues](./08-database-performance-issues.md)
- [Application Server Failures](./03-application-server-failures.md)
- [Performance Degradation](./09-performance-degradation.md)

**Useful Commands:**
```bash
# Real-time cluster health
watch -n 5 'kubectl exec -it elasticsearch-master -- curl -s "http://localhost:9200/_cluster/health?pretty"'

# Monitor search queries
kubectl logs -l app=api -n production -f | grep -i search

# Monitor indexer
kubectl logs -l app=search-indexer -n production -f
```

**Monitoring Dashboards:**
- Elasticsearch Cluster Health
- Search Performance
- Indexing Pipeline Status

---

## Runbook Version

**Version:** 1.0
**Last Updated:** 2024-01-15
**Last Reviewed By:** Sarah Lee (DevOps Lead)
**Next Review Date:** 2024-04-15
