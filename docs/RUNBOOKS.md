# Operational Runbooks

## Overview

This document provides step-by-step operational procedures for managing the Parts Finder 2026 platform during incidents and routine maintenance.

## Emergency Response

### High Error Rate Alert

**Alert**: Error rate > 1%

**Symptoms**:
- Multiple 5xx errors
- User complaints
- Increased response times

**Immediate Actions**:

1. **Check System Status**:
   ```bash
   kubectl get pods -n parts-finder
   kubectl get hpa -n parts-finder
   kubectl top nodes
   ```

2. **Check Recent Deployments**:
   ```bash
   kubectl rollout history deployment/api -n parts-finder
   ```

3. **Check Logs**:
   ```bash
   kubectl logs -l app=api -n parts-finder --tail=100
   ```

4. **If Recent Deployment**:
   ```bash
   # Rollback to previous version
   kubectl rollout undo deployment/api -n parts-finder
   kubectl rollout status deployment/api -n parts-finder
   ```

5. **Check External Dependencies**:
   - Database connectivity
   - Redis connectivity
   - External API status

6. **Scale Up if Load-Related**:
   ```bash
   kubectl scale deployment/api --replicas=20 -n parts-finder
   ```

**Root Cause Analysis**:
- Review error logs
- Check monitoring dashboards
- Analyze error patterns
- Document findings

---

### High Response Time Alert

**Alert**: p95 response time > 2000ms

**Symptoms**:
- Slow page loads
- Timeouts
- User complaints

**Immediate Actions**:

1. **Check Resource Utilization**:
   ```bash
   kubectl top pods -n parts-finder
   kubectl top nodes
   ```

2. **Check Database Performance**:
   ```bash
   # Connect to database
   psql -h $DB_HOST -U $DB_USER
   
   # Check active queries
   SELECT pid, query, state, query_start
   FROM pg_stat_activity
   WHERE state != 'idle'
   ORDER BY query_start;
   
   # Kill long-running queries if necessary
   SELECT pg_terminate_backend(pid);
   ```

3. **Check Cache Hit Rate**:
   ```bash
   # Check Redis metrics
   redis-cli INFO stats | grep keyspace_hits
   redis-cli INFO stats | grep keyspace_misses
   ```

4. **Scale Up Immediately**:
   ```bash
   kubectl scale deployment/api --replicas=30 -n parts-finder
   kubectl scale deployment/worker --replicas=20 -n parts-finder
   ```

5. **Check Circuit Breakers**:
   ```bash
   curl http://api-service/metrics | grep circuit_breaker
   ```

**Follow-Up**:
- Review slow query logs
- Analyze performance metrics
- Identify optimization opportunities

---

### Pod Crash Loop

**Alert**: Pod restarting frequently

**Symptoms**:
- Pod in CrashLoopBackOff state
- Increased error rate
- Reduced capacity

**Immediate Actions**:

1. **Check Pod Status**:
   ```bash
   kubectl get pods -n parts-finder | grep -v Running
   kubectl describe pod <pod-name> -n parts-finder
   ```

2. **Check Logs**:
   ```bash
   # Current logs
   kubectl logs <pod-name> -n parts-finder
   
   # Previous logs
   kubectl logs <pod-name> -n parts-finder --previous
   ```

3. **Check Events**:
   ```bash
   kubectl get events -n parts-finder --sort-by='.lastTimestamp'
   ```

4. **Check Resource Limits**:
   ```bash
   kubectl describe pod <pod-name> -n parts-finder | grep -A 5 Limits
   ```

5. **Common Causes & Fixes**:

   **Out of Memory**:
   ```bash
   # Increase memory limit
   kubectl set resources deployment/api \
     --limits=memory=2Gi \
     --requests=memory=1Gi \
     -n parts-finder
   ```

   **Failed Health Checks**:
   ```bash
   # Check health endpoint
   kubectl exec <pod-name> -n parts-finder -- curl localhost:3000/health
   
   # Adjust probe settings if needed
   kubectl edit deployment/api -n parts-finder
   ```

   **Application Error**:
   - Review application logs
   - Check environment variables
   - Verify configuration

---

### Database Connection Pool Exhausted

**Alert**: Connection pool utilization > 90%

**Symptoms**:
- Connection timeout errors
- Slow queries
- Increased response times

**Immediate Actions**:

1. **Check Current Connections**:
   ```bash
   psql -h $DB_HOST -U $DB_USER -c "
   SELECT count(*) as total_connections
   FROM pg_stat_activity;
   "
   ```

2. **Check Long-Running Connections**:
   ```bash
   psql -h $DB_HOST -U $DB_USER -c "
   SELECT pid, usename, application_name, state, 
          now() - state_change as duration
   FROM pg_stat_activity
   WHERE state != 'idle'
   ORDER BY duration DESC;
   "
   ```

3. **Kill Idle Connections** (if safe):
   ```bash
   psql -h $DB_HOST -U $DB_USER -c "
   SELECT pg_terminate_backend(pid)
   FROM pg_stat_activity
   WHERE state = 'idle in transaction'
   AND now() - state_change > interval '5 minutes';
   "
   ```

4. **Increase Pool Size** (temporary):
   ```bash
   kubectl set env deployment/api \
     DB_POOL_MAX=150 \
     -n parts-finder
   ```

5. **Check for Connection Leaks**:
   - Review application logs
   - Check for missing connection.release() calls
   - Monitor connection lifecycle

---

### High Queue Depth

**Alert**: Queue depth > 10,000

**Symptoms**:
- Jobs taking too long to process
- Delayed notifications
- Background tasks backing up

**Immediate Actions**:

1. **Check Queue Status**:
   ```bash
   # For BullMQ with Redis
   redis-cli LLEN bull:queue-name:wait
   redis-cli LLEN bull:queue-name:active
   redis-cli LLEN bull:queue-name:failed
   ```

2. **Scale Up Workers**:
   ```bash
   kubectl scale deployment/worker --replicas=30 -n parts-finder
   ```

3. **Check Worker Health**:
   ```bash
   kubectl logs -l app=worker -n parts-finder --tail=50
   kubectl top pods -l app=worker -n parts-finder
   ```

4. **Check for Failed Jobs**:
   ```bash
   redis-cli LRANGE bull:queue-name:failed 0 10
   ```

5. **Pause Queue if Necessary**:
   ```bash
   # Via application API
   curl -X POST http://api-service/admin/queue/pause \
     -H "Authorization: Bearer $ADMIN_TOKEN"
   ```

6. **Clear Old Jobs** (if safe):
   ```bash
   # Via application API
   curl -X POST http://api-service/admin/queue/clean \
     -H "Authorization: Bearer $ADMIN_TOKEN" \
     -d '{"grace": 86400000, "status": "completed"}'
   ```

---

### Circuit Breaker Open

**Alert**: Circuit breaker opened for critical service

**Symptoms**:
- Requests failing immediately
- Fallback responses
- Downstream service unavailable

**Immediate Actions**:

1. **Check Circuit Breaker Status**:
   ```bash
   curl http://api-service/metrics | grep circuit_breaker_state
   ```

2. **Identify Affected Service**:
   - Check alert details
   - Review monitoring dashboard

3. **Check Downstream Service**:
   ```bash
   # Database
   psql -h $DB_HOST -U $DB_USER -c "SELECT 1"
   
   # Redis
   redis-cli PING
   
   # External API
   curl https://external-api.com/health
   ```

4. **Temporary Mitigations**:
   - Verify fallback working correctly
   - Increase circuit breaker threshold (if appropriate)
   - Route traffic to alternate service

5. **Reset Circuit Breaker** (after fixing root cause):
   ```bash
   curl -X POST http://api-service/admin/circuit-breaker/reset \
     -H "Authorization: Bearer $ADMIN_TOKEN" \
     -d '{"breaker": "database"}'
   ```

---

## Routine Maintenance

### Scaling Up for Expected Traffic

**Scenario**: Expecting 2x normal traffic

**Procedure**:

1. **Pre-scale Resources**:
   ```bash
   # Scale API pods
   kubectl scale deployment/api --replicas=40 -n parts-finder
   
   # Scale worker pods
   kubectl scale deployment/worker --replicas=25 -n parts-finder
   
   # Scale cache
   kubectl scale statefulset/redis --replicas=8 -n parts-finder
   ```

2. **Adjust HPA Limits**:
   ```bash
   kubectl patch hpa api-hpa -n parts-finder \
     --patch '{"spec":{"minReplicas":40,"maxReplicas":80}}'
   ```

3. **Warm Caches**:
   ```bash
   curl -X POST http://api-service/admin/cache/warm \
     -H "Authorization: Bearer $ADMIN_TOKEN"
   ```

4. **Monitor During Event**:
   - Watch Grafana dashboards
   - Monitor error rates
   - Check response times
   - Verify auto-scaling working

5. **Scale Down After Event**:
   ```bash
   kubectl scale deployment/api --replicas=10 -n parts-finder
   kubectl patch hpa api-hpa -n parts-finder \
     --patch '{"spec":{"minReplicas":3,"maxReplicas":50}}'
   ```

---

### Deploying New Version

**Zero-Downtime Deployment Procedure**:

1. **Pre-Deployment Checks**:
   ```bash
   # Verify current system health
   kubectl get pods -n parts-finder
   kubectl get hpa -n parts-finder
   
   # Check current version
   kubectl get deployment/api -n parts-finder -o yaml | grep image:
   ```

2. **Update Image**:
   ```bash
   kubectl set image deployment/api \
     api=partsfinder/api:v1.2.3 \
     -n parts-finder
   ```

3. **Monitor Rollout**:
   ```bash
   kubectl rollout status deployment/api -n parts-finder
   
   # Watch pods
   watch kubectl get pods -n parts-finder
   ```

4. **Verify New Version**:
   ```bash
   # Check health endpoint
   curl http://api-service/health
   
   # Check version endpoint
   curl http://api-service/version
   
   # Run smoke tests
   ./scripts/smoke-test.sh
   ```

5. **Rollback if Issues**:
   ```bash
   kubectl rollout undo deployment/api -n parts-finder
   kubectl rollout status deployment/api -n parts-finder
   ```

---

### Database Maintenance

**Procedure for Database Maintenance Window**:

1. **Pre-Maintenance**:
   ```bash
   # Enable maintenance mode
   kubectl set env deployment/api MAINTENANCE_MODE=true -n parts-finder
   
   # Scale down to minimum
   kubectl scale deployment/api --replicas=1 -n parts-finder
   ```

2. **Backup Database**:
   ```bash
   pg_dump -h $DB_HOST -U $DB_USER -d $DB_NAME \
     -F c -f backup_$(date +%Y%m%d_%H%M%S).dump
   ```

3. **Perform Maintenance**:
   ```bash
   # Vacuum
   psql -h $DB_HOST -U $DB_USER -d $DB_NAME -c "VACUUM ANALYZE;"
   
   # Reindex
   psql -h $DB_HOST -U $DB_USER -d $DB_NAME -c "REINDEX DATABASE $DB_NAME;"
   ```

4. **Post-Maintenance**:
   ```bash
   # Verify database
   psql -h $DB_HOST -U $DB_USER -d $DB_NAME -c "SELECT 1;"
   
   # Disable maintenance mode
   kubectl set env deployment/api MAINTENANCE_MODE=false -n parts-finder
   
   # Scale back up
   kubectl scale deployment/api --replicas=10 -n parts-finder
   ```

---

### Cache Clearing

**When to Clear Cache**:
- After data migration
- After schema changes
- Corrupted cache data
- Testing

**Procedure**:

1. **Clear Redis Cache**:
   ```bash
   # All keys
   redis-cli FLUSHALL
   
   # Specific pattern
   redis-cli KEYS "user:*" | xargs redis-cli DEL
   ```

2. **Clear Application Cache**:
   ```bash
   curl -X POST http://api-service/admin/cache/clear \
     -H "Authorization: Bearer $ADMIN_TOKEN"
   ```

3. **Warm Cache**:
   ```bash
   curl -X POST http://api-service/admin/cache/warm \
     -H "Authorization: Bearer $ADMIN_TOKEN"
   ```

---

## Monitoring and Alerts

### Accessing Dashboards

**Grafana**:
```bash
kubectl port-forward -n monitoring svc/grafana 3000:3000
# Access: http://localhost:3000
```

**Prometheus**:
```bash
kubectl port-forward -n monitoring svc/prometheus 9090:9090
# Access: http://localhost:9090
```

### Key Metrics to Monitor

1. **Response Times**: p50, p95, p99
2. **Error Rates**: 4xx, 5xx
3. **Throughput**: requests/sec
4. **Resource Usage**: CPU, memory, disk
5. **Cache Performance**: hit rate, operations/sec
6. **Queue Depth**: waiting, active jobs
7. **Database**: connections, query time
8. **Pod Count**: current vs desired replicas

---

## Troubleshooting Tools

### Debugging Pod Issues

```bash
# Get pod details
kubectl describe pod <pod-name> -n parts-finder

# View logs
kubectl logs <pod-name> -n parts-finder --tail=100 -f

# Execute command in pod
kubectl exec -it <pod-name> -n parts-finder -- /bin/sh

# Check environment variables
kubectl exec <pod-name> -n parts-finder -- env

# Port forward for local testing
kubectl port-forward <pod-name> 3000:3000 -n parts-finder
```

### Network Debugging

```bash
# Test connectivity
kubectl run -it --rm debug --image=nicolaka/netshoot --restart=Never -- /bin/bash

# Inside debug pod
curl http://api-service:3000/health
nslookup api-service
ping api-service
```

### Performance Debugging

```bash
# Check resource usage
kubectl top pods -n parts-finder
kubectl top nodes

# Get detailed metrics
kubectl get --raw /apis/metrics.k8s.io/v1beta1/nodes
kubectl get --raw /apis/metrics.k8s.io/v1beta1/namespaces/parts-finder/pods
```

---

## Escalation Procedures

### Severity Levels

**Critical (P1)**:
- Complete outage
- Data loss
- Security breach
- Escalate immediately to on-call engineer

**High (P2)**:
- Significant performance degradation
- Partial outage
- High error rate
- Escalate within 15 minutes

**Medium (P3)**:
- Minor performance issues
- Non-critical features affected
- Escalate within 1 hour

**Low (P4)**:
- Minimal impact
- Cosmetic issues
- Handle during business hours

### Contact Information

**On-Call Engineer**: PagerDuty alert
**Engineering Lead**: [Contact info]
**DevOps Team**: [Contact info]
**Database Admin**: [Contact info]

---

## Post-Incident Review

After resolving an incident:

1. **Document Timeline**:
   - When incident started
   - When detected
   - Actions taken
   - When resolved

2. **Root Cause Analysis**:
   - What caused the incident
   - Why it wasn't detected earlier
   - What could prevent it

3. **Action Items**:
   - Monitoring improvements
   - Code changes needed
   - Documentation updates
   - Training needs

4. **Share Learnings**:
   - Team postmortem meeting
   - Update runbooks
   - Improve alerting

## Related Documentation

- [Scaling Architecture](./SCALING-ARCHITECTURE.md)
- [Performance Tuning](./PERFORMANCE-TUNING.md)
- [Monitoring Guide](./MONITORING.md)
