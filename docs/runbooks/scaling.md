# Scaling Procedures Runbook

## Overview

This runbook describes manual and automatic scaling procedures for the Parts Business Finder platform.

## Automatic Scaling

### Horizontal Pod Autoscaler (HPA)

The API service automatically scales based on:
- CPU utilization (target: 70%)
- Memory utilization (target: 75%)
- Request rate (target: 1000 req/s per pod)

**Configuration**:
- Minimum replicas: 5
- Maximum replicas: 20
- Scale up: Immediate when threshold exceeded
- Scale down: 5-minute stabilization window

### Cluster Autoscaler

EKS nodes automatically scale when:
- Pods pending due to insufficient resources
- Nodes underutilized for extended period

**Configuration**:
- Minimum nodes: 3
- Maximum nodes: 20
- Scale down delay: 10 minutes

## Manual Scaling Procedures

### Scale Application Pods

**When to use**: Anticipated traffic spike, performance issues

```bash
# Check current state
kubectl get deployment parts-api -n production

# Scale up
kubectl scale deployment parts-api -n production --replicas=15

# Verify scaling
kubectl get pods -n production -l app=parts-api -w
```

### Scale Down After Event

```bash
# Scale back to normal
kubectl scale deployment parts-api -n production --replicas=5

# Or let HPA manage (recommended)
kubectl patch hpa parts-api -n production -p '{"spec":{"minReplicas":5}}'
```

### Adjust HPA Limits

**For expected high traffic**:
```bash
# Increase max replicas
kubectl patch hpa parts-api -n production -p '{"spec":{"maxReplicas":30}}'

# Increase min replicas for burst protection
kubectl patch hpa parts-api -n production -p '{"spec":{"minReplicas":10}}'
```

**Reset after event**:
```bash
kubectl patch hpa parts-api -n production -p '{"spec":{"minReplicas":5,"maxReplicas":20}}'
```

### Scale Database

**Read Replicas**:
```bash
# Add read replica
aws rds create-db-instance-read-replica \
    --db-instance-identifier parts-finder-read-2 \
    --source-db-instance-identifier parts-finder-primary \
    --db-instance-class db.r6g.xlarge

# Verify replica
aws rds describe-db-instances --db-instance-identifier parts-finder-read-2
```

**Vertical Scaling** (requires maintenance window):
```bash
# Scale up instance class
aws rds modify-db-instance \
    --db-instance-identifier parts-finder-primary \
    --db-instance-class db.r6g.2xlarge \
    --apply-immediately  # Or --no-apply-immediately for maintenance window
```

### Scale Redis Cache

```bash
# Add replica nodes (ElastiCache)
aws elasticache increase-replica-count \
    --replication-group-id parts-finder-redis \
    --new-replica-count 3 \
    --apply-immediately
```

## Pre-Event Scaling

### Before Marketing Campaign

1. **24 hours before**:
   ```bash
   # Increase minimum pods
   kubectl patch hpa parts-api -n production -p '{"spec":{"minReplicas":10}}'
   
   # Pre-warm cache
   ./scripts/cache/pre-warm.sh production
   ```

2. **1 hour before**:
   ```bash
   # Verify scaling complete
   kubectl get pods -n production -l app=parts-api
   
   # Check resource utilization
   kubectl top pods -n production
   ```

3. **During event**:
   - Monitor dashboards
   - Be ready to scale further if needed

4. **After event**:
   ```bash
   # Wait for traffic to normalize (2-4 hours)
   # Then reset scaling
   kubectl patch hpa parts-api -n production -p '{"spec":{"minReplicas":5}}'
   ```

## Emergency Scaling

### Traffic Spike Response

```bash
# Immediate scale up
kubectl scale deployment parts-api -n production --replicas=20

# Increase HPA max
kubectl patch hpa parts-api -n production -p '{"spec":{"maxReplicas":50}}'

# Monitor
watch kubectl get pods -n production -l app=parts-api
```

### Resource Exhaustion Response

```bash
# Check which resource is exhausted
kubectl describe nodes | grep -A 5 "Allocated resources"

# If node resources exhausted, scale cluster
# (Cluster Autoscaler should handle automatically)

# If specific pods need more resources
kubectl set resources deployment parts-api -n production \
    --limits=cpu=2000m,memory=2Gi \
    --requests=cpu=500m,memory=1Gi
```

## Scaling Metrics to Monitor

| Metric | Normal | Warning | Critical |
|--------|--------|---------|----------|
| CPU per pod | < 50% | 50-70% | > 70% |
| Memory per pod | < 60% | 60-75% | > 75% |
| Request rate | < 800/pod | 800-1000/pod | > 1000/pod |
| Response time | < 200ms | 200-500ms | > 500ms |

## Cost Considerations

### Scaling Cost Impact

| Change | Estimated Cost Impact |
|--------|----------------------|
| +5 pods | ~$150/month |
| +1 RDS read replica | ~$300/month |
| Instance upgrade (db.r6g.xl → 2xl) | ~$500/month |

### Cost-Effective Scaling

1. Scale up during business hours, down at night
2. Use spot instances for non-critical workloads
3. Right-size based on actual usage patterns
4. Review and optimize monthly

## Verification Checklist

After scaling:
- [ ] All pods running and healthy
- [ ] No pending pods
- [ ] Health checks passing
- [ ] Error rate normal
- [ ] Latency within SLA
- [ ] No OOM events

## Related Documents

- [Monitoring Guide](../monitoring/README.md)
- [Incident Response](incident-response.md)
