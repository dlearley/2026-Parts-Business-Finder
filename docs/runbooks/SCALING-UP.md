# Scaling Up Runbook

**Document Version**: 1.0
**Last Updated**: 2025-01-22
**Owner**: DevOps Team
**Review Frequency**: Quarterly

---

## Purpose

This runbook provides step-by-step procedures for scaling up the 2026 Parts Business Finder platform to handle increased load, traffic spikes, or planned growth. It covers horizontal scaling (adding more instances) and vertical scaling (increasing resources) for all system components.

## When to Scale Up

### Triggers for Manual Scaling

Scale up when ANY of the following conditions are met:

#### 1. Kubernetes Cluster
- [ ] CPU utilization across cluster > 70% sustained for 15+ minutes
- [ ] Memory utilization across cluster > 80% sustained for 15+ minutes
- [ ] Unable to schedule pods due to insufficient resources
- [ ] Pod eviction rate > 5 pods per hour
- [ ] Pending pods > 10 for more than 5 minutes

#### 2. Application Services
- [ ] API latency p95 > 500ms sustained
- [ ] API error rate > 1% sustained
- [ ] Request queue length > 100 per service instance
- [ ] Target CPU utilization > 70% for autoscaled services
- [ ] Target memory utilization > 80% for autoscaled services

#### 3. Database
- [ ] PostgreSQL CPU utilization > 70% sustained
- [ ] PostgreSQL active connections > 80% of max_connections
- [ ] Read replica lag > 5 seconds
- [ ] Query response time p95 > 200ms
- [ ] Connection pool wait time > 50ms

#### 4. Cache Layer
- [ ] Redis cache hit rate < 70%
- [ ] Redis memory usage > 85%
- [ ] Redis latency p99 > 10ms
- [ ] Cache eviction rate > 1000 keys/minute

#### 5. External Indicators
- [ ] Planned marketing campaign
- [ ] Expected traffic spike (holiday, event)
- [ ] New feature launch with anticipated load
- [ ] Customer SLA requires higher capacity
- [ ] Business growth projections

## Pre-Scaling Checklist

Before scaling any component, ensure:

- [ ] **Alert Stakeholders**: Notify on-call team, product team, and business stakeholders
- [ ] **Check Monitoring**: Review current metrics and capacity dashboards
- [ ] **Verify Health**: All existing services healthy (no ongoing incidents)
- [ ] **Backup Current State**: Document current configuration, scale settings
- [ ] **Load Test if Possible**: Validate new capacity with performance testing
- [ ] **Review Budget**: Confirm scaling costs are approved
- [ ] **Check Dependencies**: Verify downstream systems can handle additional load

## Scaling Procedures

### 1. Horizontal Pod Scaling (HPA)

**For services with HorizontalPodAutoscaler enabled:**

```bash
# Check current HPA status
kubectl get hpa -n parts-finder
kubectl describe hpa api-service -n parts-finder

# Temporarily increase min/max replicas for planned scale-up
kubectl patch hpa api-service -n parts-finder --type='merge' -p '
{
  "spec": {
    "minReplicas": 5,
    "maxReplicas": 30
  }
}
'

# Monitor scaling activity
kubectl get pods -n parts-finder -w
kubectl logs -f deployment/api-service -n parts-finder
```

**Expected Timeline**: 1-3 minutes for new pods to be ready

**Rollback**: `kubectl rollout undo deployment/api-service -n parts-finder`

---

### 2. Manual Pod Scaling

**For services without HPA or manual override:**

```bash
# Scale specific deployment
kubectl scale deployment api-service -n parts-finder --replicas=10

# Verify scaling
kubectl get deployment api-service -n parts-finder
kubectl get pods -n parts-finder -l app=api-service

# Monitor service health
kubectl logs -f deployment/api-service -n parts-finder | grep -E "ERROR|WARN"

# Check endpoint availability
kubectl get endpoints api-service -n parts-finder
```

**Expected Timeline**: 30 seconds to 2 minutes for new pods to start

**Rollback**: `kubectl scale deployment api-service -n parts-finder --replicas=3`

---

### 3. Cluster Node Scaling

**Scale up Kubernetes cluster nodes:**

```bash
# Check current node utilization
kubectl top nodes
kubectl get nodes -l nodegroup=parts-finder-workers

# Edit node group configuration (using eksctl)
eksctl scale nodegroup --cluster=parts-finder-prod --name=workers --nodes=15 --nodes-max=30

# Alternative: AWS Management Console
# 1. Go to EKS Console → Select Cluster → Configuration → Compute
# 2. Select Node Group → Edit
# 3. Update desired/min/max nodes

# Verify new nodes joining
watch kubectl get nodes -l nodegroup=parts-finder-workers

# Monitor node status
describe kubectl describe nodes -l nodegroup=parts-finder-workers
```

**Expected Timeline**: 3-5 minutes for nodes to join cluster
**Cost Impact**: $0.34/hour per c6i.2xlarge node

**Rollback**: `eksctl scale nodegroup --cluster=parts-finder-prod --name=workers --nodes=9 --nodes-max=20`

---

### 4. Database Read Replica Scaling

**Add read replicas to PostgreSQL cluster:**

```bash
# Check current replica lag and performance
kubectl exec -it postgres-primary-0 -n parts-finder -- \
  psql -c "SELECT * FROM pg_stat_replication;"

kubectl exec -it postgres-primary-0 -n parts-finder -- \
  psql -c "
    SELECT 
      client_addr,
      state,
      sent_lsn,
      write_lsn,
      flush_lsn,
      replay_lsn,
      replay_lag
    FROM pg_stat_replication;
  "

# Using AWS CLI to add read replica
aws rds create-db-instance-read-replica \
  --db-instance-identifier partsfinder-replica-3 \
  --source-db-instance-identifier partsfinder-primary \
  --db-instance-class db.r6g.2xlarge \
  --availability-zone us-east-1c \
  --tags Key=Environment,Value=production Key=Purpose,Value=read-scaling

# Monitor replica creation
aws rds describe-db-instances \
  --db-instance-identifier partsfinder-replica-3 \
  --query 'DBInstances[0].{Status:DBInstanceStatus,ReplicaLag:ReadReplicaLag}'

# Wait for "available" status
```

**Expected Timeline**: 15-30 minutes for replica to be created and synced
**Cost Impact**: ~$438/month per db.r6g.2xlarge replica

**Rollback**: `aws rds delete-db-instance --db-instance-identifier partsfinder-replica-3`

---

### 5. Database Vertical Scaling

**Increase database instance size:**

```bash
# Check current database metrics (RDS Console or CLI)
aws cloudwatch get-metric-statistics \
  --namespace AWS/RDS \
  --metric-name CPUUtilization \
  --dimensions Name=DBInstanceIdentifier,Value=partsfinder-primary \
  --start-time $(date -u -d '1 hour ago' +%Y-%m-%dT%H:%M:%S) \
  --end-time $(date -u +%Y-%m-%dT%H:%M:%S) \
  --period 3600 \
  --statistics Average

# Verify有足够的停机时间窗口
# Recommended: Maintenance window or low-traffic period

# Modify database instance class
aws rds modify-db-instance \
  --db-instance-identifier partsfinder-primary \
  --db-instance-class db.r6g.4xlarge \
  --apply-immediately \
  --tags Key=ScalingEvent,Value=$(date +%Y%m%d-%H%M%S)

# Monitor scaling progress
aws rds describe-db-instances \
  --db-instance-identifier partsfinder-primary \
  --query 'DBInstances[0].{Status:DBInstanceStatus,Class:DBInstanceClass}'

# Wait for "available" status
```

**Expected Timeline**: 5-10 minutes downtime (if apply-immediately)
**Cost Impact**: $876/month (db.r6g.2xlarge → db.r6g.4xlarge)

**Rollback**: `aws rds modify-db-instance --db-instance-identifier partsfinder-primary --db-instance-class db.r6g.2xlarge --apply-immediately`

---

### 6. Cache Cluster Scaling

**Scale Redis cluster shards:**

```bash
# Check current Redis metrics
redis-cli -h partsfinder-redis.abc1.cache.amazonaws.com INFO memory
redis-cli -h partsfinder-redis.abc1.cache.amazonaws.com INFO stats

# Monitor cache hit rate
redis-cli -h partsfinder-redis.abc1.cache.amazonaws.com INFO stats | grep keyspace_hits

# Scale Redis cluster using AWS CLI
aws elasticache modify-replication-group \
  --replication-group-id partsfinder-redis \
  --node-group-count 4 \
  --apply-immediately

# Alternative: Scale node type for more memory
aws elasticache modify-replication-group \
  --replication-group-id partsfinder-redis \
  --cache-node-type cache.r6g.xlarge \
  --apply-immediately

# Monitor scaling progress
aws elasticache describe-replication-groups \
  --replication-group-id partsfinder-redis \
  --query 'ReplicationGroups[0].Status'

# Check node status
aws elasticache describe-replication-groups \
  --replication-group-id partsfinder-redis \
  --query 'ReplicationGroups[0].NodeGroups[*].NodeGroupMembers[*].{ID:CacheNodeId,Status:CacheNodeStatus}'
```

**Expected Timeline**: 10-15 minutes for cluster scaling
**Cost Impact**: 
- Add shard: $219/month (cache.r6g.large)
- Node upgrade (2xlarge): $438/month

**Rollback**: Reverse the modify command with previous values

---

### 7. Elasticsearch Scaling

**Scale Elasticsearch cluster for search functionality:**

```bash
# Check current cluster health
curl -X GET "localhost:9200/_cluster/health?pretty"

# Check node statistics
curl -X GET "localhost:9200/_cat/nodes?v&pretty"

# Scale Elasticsearch using Kubernetes
kubectl scale statefulset elasticsearch-data -n parts-finder --replicas=4

# Increase resource allocation
kubectl patch statefulset elasticsearch-data -n parts-finder --type='json' -p='[
  {"op": "replace", "path": "/spec/template/spec/containers/0/resources/requests/memory", "value": "8Gi"},
  {"op": "replace", "path": "/spec/template/spec/containers/0/resources/limits/memory", "value": "16Gi"}
]'

# Monitor cluster rebalancing
curl -X GET "localhost:9200/_cat/recovery?v&pretty"
watch -n 5 'curl -s -X GET "localhost:9200/_cat/shards?h=index,shard,prirep,state,unassigned.reason&pretty"'
```

**Expected Timeline**: 10-20 minutes for node addition, 30-60 minutes for full rebalancing
**Cost Impact**: Variable based on instance types

**Rollback**: `kubectl scale statefulset elasticsearch-data -n parts-finder --replicas=3`

---

### 8. Load Balancer Scaling

**Adjust Application Load Balancer settings:**

```bash
# Check current ALB target groups
aws elbv2 describe-target-groups \
  --names partsfinder-api-tg \
  --query 'TargetGroups[0].{ARN:TargetGroupArn,HC:HealthCheckIntervalSeconds}'

# Update target group health check settings
aws elbv2 modify-target-group \
  --target-group-arn arn:aws:elasticloadbalancing:us-east-1:123456789:targetgroup/partsfinder-api-tg/12345 \
  --health-check-interval-seconds 15 \
  --healthy-threshold-count 2 \
  --unhealthy-threshold-count 3

# Check load balancer attributes
aws elbv2 describe-load-balancer-attributes \
  --load-balancer-arn arn:aws:elasticloadbalancing:us-east-1:123456789:loadbalancer/app/partsfinder-alb/12345

# Enable cross-zone load balancing (improved distribution)
aws elbv2 modify-load-balancer-attributes \
  --load-balancer-arn arn:aws:elasticloadbalancing:us-east-1:123456789:loadbalancer/app/partsfinder-alb/12345 \
  --attributes Key=load_balancing.cross_zone.enabled,Value=true
```

**Expected Timeline**: Immediate effect
**Cost Impact**: Minimal to none

**Rollback**: Reverse the attribute modifications

---

### 9. CDN Caching Layer Scaling

**Optimize CloudFront distribution for increased traffic:**

```bash
# Check current CloudFront distribution
aws cloudfront get-distribution --id EDFDVBD6EXAMPLE

# Update cache behavior for better performance
aws cloudfront update-distribution \
  --id EDFDVBD6EXAMPLE \
  --distribution-config file://updated-cache-config.json

# Invalidate cache if needed (use sparingly)
aws cloudfront create-invalidation \
  --distribution-id EDFDVBD6EXAMPLE \
  --paths "/*"

# Increase origin request timeout (if upstream is slow)
# Update in distribution config JSON file
{
  "Origins": {
    "Items": [{
      "CustomOriginConfig": {
        "OriginReadTimeout": 60,  // Increased from 30
        "OriginKeepaliveTimeout": 10
      }
    }]
  }
}
```

**Expected Timeline**: 5-15 minutes for distribution update
**Cost Impact**: Variable based on traffic (request/data transfer fees)

**Rollback**: Deploy previous configuration

---

### 10. Worker Service Scaling

**Scale background job workers:**

```bash
# Check current queue depths
kubectl -n parts-finder exec -it redis-client -- redis-cli LLEN bull:email:wait
kubectl -n parts-finder exec -it redis-client -- redis-cli LLEN bull:notification:wait
kubectl -n parts-finder exec -it redis-client -- redis-cli LLEN bull:data-sync:wait

# Check worker metrics (using Bull Arena or similar)
kubectl -n parts-finder port-forward svc/worker-metrics 3000:3000
open http://localhost:3000

# Scale specific worker deployments
kubectl scale deployment email-worker -n parts-finder --replicas=5
kubectl scale deployment notification-worker -n parts-finder --replicas=3
kubectl scale deployment data-sync-worker -n parts-finder --replicas=2

# Monitor queue processing rates
kubectl -n parts-finder exec -it redis-client -- redis-cli --eval get_queue_stats.lua

# Check worker logs
kubectl logs -f deployment/email-worker -n parts-finder --tail=100
```

**Expected Timeline**: 30-60 seconds for new workers to process jobs
**Cost Impact**: Minimal CPU/memory per worker pod

**Rollback**: `kubectl scale deployment email-worker -n parts-finder --replicas=2`

---

## Multi-Component Scaling Strategy

### For High-Traffic Events

When anticipating major traffic (marketing campaign, product launch):

1. **1 Week Before**: Load test current capacity, identify bottlenecks
2. **3 Days Before**: Scale components 20% above current baseline
3. **1 Day Before**: Review monitoring dashboards, set additional alerts
4. **Day Of**: Watch metrics closely, ready for manual scaling
5. **Post Event**: Gradual scale-down over 2-3 days if no follow-up events

```bash
#!/bin/bash
# Example: Pre-emptive scaling script
# Run this 1 day before expected high traffic

# Scale API services
kubectl scale deployment api-service -n parts-finder --replicas=15
kubectl scale deployment leads-service -n parts-finder --replicas=12
kubectl scale deployment deals-service -n parts-finder --replicas=10

# Scale workers
kubectl scale deployment email-worker -n parts-finder --replicas=8
kubectl scale deployment notification-worker -n parts-finder --replicas=6

# Scale database connection pools (via ConfigMap)
kubectl patch configmap db-config -n parts-finder --patch \
  '{"data":{"max_connections":"200","pool_size":"50"}}'

# Restart pods to pick up new config
kubectl rollout restart deployment -n parts-finder -l tier=api
```

---

## Verification Steps

### After Scaling Each Component

#### 1. Health Checks
```bash
# Check service health endpoints
curl -f https://api.partsfinder.com/health

# Check Kubernetes pod health
kubectl get pods -n parts-finder | grep -v Running

# Check load balancer target health
aws elbv2 describe-target-health \
  --target-group-arn arn:aws:elasticloadbalancing:us-east-1:123456789:targetgroup/partsfinder-api-tg/12345
```

#### 2. Performance Validation
```bash
# Run load test
k6 run --vus 50 --duration 5m load-test.js

# Monitor response times
kubectl logs -f deployment/api-gateway -n parts-finder | grep "response_time"

# Check database performance
kubectl exec -it postgres-primary-0 -n parts-finder -- \
  psql -c "SELECT * FROM pg_stat_activity WHERE state = 'active';"
```

#### 3. Cost Monitoring
```bash
# Check current resource costs
aws cost-explorer get-cost-and-usage \
  --time-period Start=$(date -d '7 days ago' +%Y-%m-%d),End=$(date +%Y-%m-%d) \
  --granularity DAILY \
  --metrics BlendedCost \
  --group-by Type=DIMENSION,Key=SERVICE
```

---

## Rollback Procedures

### Emergency Rollback

If scaling causes issues:

```bash
# Emergency scale-down (set to minimum capacity)
kubectl scale deployment api-service -n parts-finder --replicas=3
kubectl scale deployment leads-service -n parts-finder --replicas=3
kubectl scale deployment deals-service -n parts-finder --replicas=3

# Rollback cluster node scaling to baseline
eksctl scale nodegroup --cluster=parts-finder-prod --name=workers --nodes=9 --nodes-max=9

# Rollback database if urgently needed (may cause downtime)
aws rds modify-db-instance \
  --db-instance-identifier partsfinder-primary \
  --db-instance-class db.r6g.2xlarge \
  --apply-immediately
```

---

## Post-Scaling Monitoring

### First 30 Minutes
- Monitor error rates every 5 minutes
- Watch response time percentiles
- Check pod restart counts
- Verify all health checks passing

### First 24 Hours
- Review CPU/memory utilization
- Check application logs for errors
- Monitor database connection pools
- Validate cache hit rates
- Confirm cost impact within expected range

### Ongoing
- Set up automated alerts for new capacity thresholds
- Update runbooks with lessons learned
- Document any issues or unexpected behavior
- Schedule follow-up review in 1 week

---

## Additional Resources

- [Kubernetes Autoscaling Documentation](https://kubernetes.io/docs/concepts/workloads/autoscaling/)
- [RDS Scaling Best Practices](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_ReadRepl.html)
- [Redis Cluster Scaling](https://docs.aws.amazon.com/AmazonElastiCache/latest/red-ug/Scaling.html)
- [Emergency Contact Escalation](../incidents/P1-OUTAGE.md)

---

## Change Log

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0 | 2025-01-22 | DevOps Team | Initial runbook creation |