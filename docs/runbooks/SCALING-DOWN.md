# Scaling Down Runbook

**Document Version**: 1.0
**Last Updated**: 2025-01-22
**Owner**: DevOps Team
**Review Frequency**: Quarterly

---

## Purpose

This runbook provides step-by-step procedures for scaling down the 2026 Parts Business Finder platform to optimize costs during low-traffic periods, after events, or as part of cost optimization initiatives. Proper scaling down maintains service reliability while reducing resource costs.

## When to Scale Down

### Triggers for Scaling Down

Scale down when ALL of the following conditions are met:

#### 1. Kubernetes Cluster
- [ ] CPU utilization across cluster < 30% sustained for 24+ hours
- [ ] Memory utilization across cluster < 40% sustained for 24+ hours
- [ ] No pending pods waiting for resources
- [ ] All services healthy with no incidents in past 24 hours
- [ ] Peak traffic period clearly ended (verified with metrics)

#### 2. Application Services
- [ ] API latency p95 < 100ms with current capacity
- [ ] API error rate < 0.1% sustained
- [ ] Target CPU utilization < 30% for autoscaled services
- [ ] Target memory utilization < 40% for autoscaled services
- [ ] Request queue length < 10 per service instance

#### 3. Database
- [ ] PostgreSQL CPU utilization < 25% sustained
- [ ] Active connections < 30% of max_connections
- [ ] Read replica lag < 1 second (for removal consideration)
- [ ] Query response time p95 < 50ms

#### 4. Cache Layer
- [ ] Redis cache hit rate > 80%
- [ ] Redis memory usage < 60%
- [ ] Redis latency p99 < 5ms

#### 5. Business Triggers
- [ ] Post-marketing campaign (48+ hours after peak)
- [ ] Off-peak hours pattern established (weekends, nights)
- [ ] End of busy season with projected low traffic
- [ ] Cost optimization initiative approved
- [ ] Development/staging environments during off-hours

## Pre-Scaling Checklist

Before scaling down any component, ensure:

- [ ] **Alert Stakeholders**: Notify on-call team of planned scale-down
- [ ] **Check Business Calendar**: Confirm no upcoming events or campaigns
- [ ] **Verify Metrics Trend**: Ensure low utilization is sustained, not temporary dip
- [ ] **Document Current State**: Record current configuration before changes
- [ ] **Plan for Rapid Scale-Up**: Prepare to quickly scale back up if needed
- [ ] **Check SLAs**: Ensure scaled-down capacity still meets SLAs
- [ ] **Testing Window**: Schedule during business hours for first attempt
- [ ] **Rollback Prepared**: Have rollback procedure ready

## Scaling Down Procedures

### 1. Horizontal Pod Scaling Down

**Reduce pod replicas for over-provisioned services:**

```bash
# Check current resource utilization
kubectl top pods -n parts-finder --sort-by=cpu

# Check HPA recommendations
kubectl get hpa -n parts-finder

# Gradual scale-down by 25%
# For services currently at 16 replicas, reduce to 12
current_replicas=$(kubectl get deployment api-service -n parts-finder -o=jsonpath='{.spec.replicas}')
new_replicas=$((current_replicas * 3 / 4))  # 75% of current

if [ $new_replicas -lt 3 ]; then
  new_replicas=3  # Minimum 3 replicas for HA
fi

echo "Scaling api-service from $current_replicas to $new_replicas replicas"
kubectl scale deployment api-service -n parts-finder --replicas=$new_replicas

# Monitor for 30 minutes before further scaling
echo "Monitoring service health for 30 minutes..."
sleep 1800

# Verify service health
curl -f https://api.partsfinder.com/health
kubectl get pods -n parts-finder -l app=api-service
```

**Conservative Approach - Reduce by 25% increments:**
```bash
#!/bin/bash
# Scale down multiple services conservatively

declare -A services=(
  ["api-service"]=16
  ["leads-service"]=12
  ["deals-service"]=10
  ["users-service"]=8
)

for service in "${!services[@]}"; do
  current=$(kubectl get deployment $service -n parts-finder -o=jsonpath='{.spec.replicas}')
  target=${services[$service]}
  
  if [ $current -gt $target ]; then
    echo "Scaling $service from $current to $target replicas"
    kubectl scale deployment $service -n parts-finder --replicas=$target
  else
    echo "$service already at or below target ($current <= $target)"
  fi
  
  # Wait 5 minutes between services
  sleep 300
done

# Wait 1 hour, then evaluate if further scaling is possible
echo "Initial scale-down complete. Monitor for 1 hour before next iteration."
```

**Expected Timeline**: Immediate effect, monitor for 30-60 minutes between changes
**Cost Impact**: Immediate reduction in compute costs

**Rollback**: Reverse with `kubectl scale` command

---

### 2. HPA Min/Max Adjustments

**Adjust Horizontal Pod Autoscaler minimum and maximum:**

```bash
# Review current HPA settings
kubectl get hpa -n parts-finder -o yaml

# Reduce max replicas during off-peak
kubectl patch hpa api-service -n parts-finder --type='merge' -p '
{
  "spec": {
    "minReplicas": 3,
    "maxReplicas": 15
  }
}
'

# Check for services that can have lower minimums during off-peak
kubectl patch hpa batch-worker -n parts-finder --type='merge' -p '
{
  "spec": {
    "minReplicas": 1,
    "maxReplicas": 10
  }
}
'

# Monitor HPA behavior
kubectl get hpa -n parts-finder -w
kubectl top pods -n parts-finder --sort-by=cpu
```

**Expected Timeline**: Immediate effect
**Cost Impact**: Reduces baseline cost while maintaining burst capacity

**Rollback**: Reset to original values

---

### 3. Cluster Node Scale Down

**Remove unnecessary Kubernetes nodes:**

```bash
# Check node utilization
echo "Current node utilization:"
kubectl top nodes
echo ""

# Check pod distribution
echo "Pod distribution across nodes:"
kubectl get pods -n parts-finder -o wide | awk '{print $7}' | sort | uniq -c

# Identify underutilized nodes
kubectl top nodes | awk '{if (NR>1 && $3<20 && $4<25) print $1}'

# Using eksctl to scale down (recommended approach)
# Scale during low-traffic period (e.g., 2 AM local time)

# Check current node count
current_nodes=$(kubectl get nodes -l nodegroup=parts-finder-workers --no-headers | wc -l)
echo "Current worker nodes: $current_nodes"

# Calculate target (round down to nearest multiple of 3 for AZ distribution)
if [ $current_nodes -gt 12 ]; then
  target_nodes=9
elif [ $current_nodes -gt 9 ]; then
  target_nodes=6
else
  target_nodes=3
fi

echo "Scaling down to $target_nodes nodes..."
eksctl scale nodegroup \
  --cluster=parts-finder-prod \
  --name=workers \
  --nodes=$target_nodes \
  --nodes-min=$target_nodes \
  --nodes-max=$target_nodes

# Monitor node termination
watch kubectl get nodes -l nodegroup=parts-finder-workers

# Verify all pods successfully rescheduled
kubectl get pods -n parts-finder --field-selector=status.phase=Pending
```

**Safe Node Drain (Manual Alternative):**
```bash
# Identify node to remove
NODE="ip-10-0-123-45.ec2.internal"

# Cordon node (prevent new pods)
kubectl cordon $NODE

# Drain node (move existing pods)
kubectl drain $NODE --ignore-daemonsets --delete-local-data --grace-period=300

# Verify pods rescheduled
kubectl get pods -n parts-finder -o wide | grep $NODE

# After pods are moved, terminate EC2 instance
aws ec2 terminate-instances --instance-ids $(kubectl get node $NODE -o jsonpath='{.spec.providerID}' | cut -d'/' -f5)

# Remove node from cluster
kubectl delete node $NODE
```

**Expected Timeline**: 5-10 minutes for node termination and pod migration
**Cost Impact**: $0.34/hour per c6i.2xlarge node removed

**Rollback**: `eksctl scale nodegroup --cluster=parts-finder-prod --name=workers --nodes=X --nodes-min=X --nodes-max=Y`

---

### 4. Database Connection Pool Optimization

**Reduce database connection pools during low traffic:**

```bash
# Check current connection usage
kubectl exec -it postgres-primary-0 -n parts-finder -- \
  psql -c "
    SELECT 
      count(*) as total_connections,
      count(*) FILTER (WHERE state = 'active') as active_connections,
      count(*) FILTER (WHERE state = 'idle') as idle_connections,
      count(*) FILTER (WHERE wait_event_type IS NOT NULL) as waiting_connections
    FROM pg_stat_activity;
  "

# Current configuration
kubectl get configmap db-config -n parts-finder -o yaml | grep -A 2 "max_connections\|pool_size"

# Reduce connection pool sizes
kubectl patch configmap db-config -n parts-finder --patch '{"data":{"max_connections":"100","pool_size":"25"}}'

# Restart pods to apply new config
kubectl rollout restart deployment -n parts-finder -l tier=api

# Monitor connection usage after change
echo "Monitoring connection usage... (5 minutes)"
sleep 300

kubectl exec -it postgres-primary-0 -n parts-finder -- \
  psql -c "
    SELECT 
      count(*) as total_connections,
      count(*) FILTER (WHERE state = 'active') as active_connections
    FROM pg_stat_activity;
  "
```

**Expected Timeline**: 2-3 minutes for pod restarts
**Cost Impact**: None direct, reduces database memory usage

**Rollback:** Patch configmap with original values and restart pods

---

### 5. Remove Excess Database Read Replicas

**Remove read replicas when no longer needed:**

```bash
# Identify replicas
echo "Current read replicas:"
aws rds describe-db-instances \
  --query 'DBInstances[?ReadReplicaDBInstanceIdentifiers!=`null`].{Primary:DBInstanceIdentifier,Replicas:ReadReplicaDBInstanceIdentifiers}'

# Check replica lag (ensure replica is caught up)
echo "Checking replica lag..."
aws rds describe-db-instances \
  --db-instance-identifier partsfinder-replica-3 \
  --query 'DBInstances[0].[ReadReplicaLag,DBInstanceStatus]'

# Ensure lag is 0 or minimal before removal
# Also check current connection distribution
kubectl exec -it postgres-primary-0 -n parts-finder -- \
  psql -c "
    SELECT ip_address, count(*) as connections  
    FROM pg_stat_activity 
    WHERE application_name = 'partsfinder-app'
    GROUP BY ip_address;
  "

# If replica has minimal connections, proceed with removal
aws rds delete-db-instance \
  --db-instance-identifier partsfinder-replica-3 \
  --skip-final-snapshot \
  --delete-automated-backups

# Wait for deletion to complete
aws rds wait db-instance-deleted --db-instance-identifier partsfinder-replica-3

# Update application configuration if referencing specific replica
kubectl patch configmap db-config -n parts-finder --patch '{"data":{"read_host":"partsfinder-replica-1"}}'
kubectl rollout restart deployment -n parts-finder -l tier=api
```

**Expected Timeline**: 5-10 minutes for replica deletion
**Cost Impact**: -$438/month per db.r6g.2xlarge replica removed

**Rollback:** Create new read replica and update configuration

---

### 6. Scale Down Worker Processes

**Reduce background worker capacity:**

```bash
# Check current queue status
echo "Current queue depths:"
kubectl -n parts-finder exec -it redis-client -- redis-cli \
  LLEN bull:email:wait \
  LLEN bull:notification:wait \
  LLEN bull:data-sync:wait

# Check worker utilization (if monitoring enabled)
echo "Worker pod CPU/memory usage:"
kubectl top pods -n parts-finder | grep worker

# Check processing rates over last hour
echo "Processing rates (jobs/minute):"
kubectl -n parts-finder exec -it redis-client -- redis-cli --eval get_processing_rates.lua

# If queues consistently low (< 100 jobs) and processing fast, scale down
echo "Scaling down workers..."

# Email workers (if queue size < 100 and processing rate > 100/min)
kubectl scale deployment email-worker -n parts-finder --replicas=2

# Notification workers (if queue size < 50 and processing rate > 50/min)
kubectl scale deployment notification-worker -n parts-finder --replicas=2

# Data sync workers (if mostly idle)
kubectl scale deployment data-sync-worker -n parts-finder --replicas=1

# Analytics workers (if scheduled to run hourly)
kubectl scale deployment analytics-worker -n parts-finder --replicas=0

# Wait 24 hours, monitor queue buildup
echo "Scaled down complete. Monitor for 24 hours."
echo "If queue depth increases > 1000, scale back up immediately."
```

**Expected Timeline**: Immediate effect
**Cost Impact**: Minimal per pod (~$5-20/month depending on resources)

**Rollback:** Scale up with `kubectl scale deployment`

---

### 7. Optimize Cache TTLs

**Reduce cache memory usage by adjusting TTLs:**

```bash
# Current memory usage
kubectl -n parts-finder exec -it redis-client -- redis-cli INFO memory

# Analyze cache hit rates
kubectl -n parts-finder exec -it redis-client -- redis-cli INFO stats | grep keyspace_hits

# Update cache configuration to be more aggressive with eviction
kubectl patch configmap cache-config -n parts-finder --patch '{"data":{"default_ttl":"1800","api_response_ttl":"300","session_ttl":"3600"}}'

# Update application cache configuration
cat > update-cache-config.js << 'EOF'
const Redis = require('ioredis');
const redis = new Redis({ /* redis config */ });

// Update TTL for existing keys (gradual migration)
redis.keys('api:response:*').then(keys => {
  keys.forEach(key => {
    redis.expire(key, 300); // Reduce from 1 hour to 5 minutes
  });
});
EOF

# Run cleanup script
node update-cache-config.js

# Monitor memory usage over next few hours
echo "Monitoring Redis memory usage..."
for i in {1..12}; do
  kubectl -n parts-finder exec -it redis-client -- redis-cli INFO memory | grep used_memory_human
  sleep 600  # Every 10 minutes
done
```

**Expected Timeline**: Immediate for new keys, gradual for existing keys
**Cost Impact**: Can reduce Redis memory pressure, delay need for larger instances

**Rollback:** Restore previous TTL values from backup

---

### 8. Disable Unused Features

**Turn off non-essential features during low-traffic periods:**

```bash
# Disable verbose logging
kubectl patch configmap app-config -n parts-finder --patch '{"data":{"log_level":"warn"}}'
kubectl rollout restart deployment -n parts-finder -l tier=api

# Reduce monitoring frequency (if sampling rates configurable)
kubectl patch configmap monitoring-config -n parts-finder --patch '{"data":{"metrics_interval":"30s"}}'

# Disable non-critical cron jobs
kubectl patch cronjob hourly-analytics -n parts-finder --type='merge' -p '{"spec":{"suspend":true}}'
kubectl patch cronjob daily-report -n parts-finder --type='merge' -p '{"spec":{"suspend":true}}'

# Pause non-essential data syncs
kubectl patch configmap sync-config -n parts-finder --patch '{"data":{"enable_crm_sync":"false","enable_analytics_sync":"false"}}'

# Verify disabled
kubectl get cronjob -n parts-finder
kubectl get configmap sync-config -n parts-finder -o yaml
```

**Expected Timeline**: Immediate effect
**Cost Impact**: Reduces compute, logging, and data transfer costs

**Rollback:** Enable features with reverse operations

---

### 9. Development/Staging Scale Down

**Aggressive scale-down for non-production environments during off-hours:**

```bash
#!/bin/bash
# scale-down-staging.sh
# Schedule to run at 7 PM local time on weekdays, all day weekends

echo "Scaling down staging environment..."

# Scale API services to minimum
kubectl config use-context staging
echo "Current replicas:"
kubectl get deployment -n parts-finder-staging -o jsonpath='{range .items[*]}{.metadata.name}{"\t"}{.spec.replicas}{"\n"}{end}'

# Scale all deployments to 1 replica (minimum for testing)
kubectl scale deployment -n parts-finder-staging --replicas=1 --all

# Scale workers to 0 (optional - can be scaled up when needed)
kubectl scale deployment -n parts-finder-staging -l tier=worker --replicas=0

# Scale down staging RDS instance (if using separate instance)
echo "Staging RDS instance needs manual scaling via AWS Console or CLI"
echo "Consider db.t3.medium or db.t3.large instead of db.r6g.2xlarge"

# For EKS cluster, scale down staging node group
echo "Staging cluster can use smaller node types or fewer nodes"
echo "Consider t3.large or t3.xlarge instead of c6i.2xlarge"

echo "Staging scale-down complete. Remember to scale up before business hours!"
```

**Expected Timeline**: Immediate effect
**Cost Impact**: Can reduce staging costs by 60-80% ($500-1500/month)

**Rollback:** Run scale-up script before business hours

---

### 10. Multi-Component Conservative Scale Down

**Gradual scale-down with monitoring between each step:**

```bash
#!/bin/bash
# conservative-scale-down.sh
# Run during business hours only, with monitoring between steps

echo "Starting conservative scale-down process..."
echo "Monitoring interval: 60 minutes between steps"

# Step 1: Reduce HPA max replicas by 25%
echo "Step 1: Adjusting HPA max replicas..."
kubectl get hpa -n parts-finder -o yaml | \
  sed 's/maxReplicas: [0-9]*/maxReplicas: 15/' | \
  kubectl apply -f -

sleep 3600  # Wait 1 hour

echo "Step 1 complete. Health check..."
curl -f https://api.partsfinder.com/health || exit 1

# Step 2: Scale down non-critical workers
echo "Step 2: Scaling down analytics and data-sync workers..."
kubectl scale deployment analytics-worker -n parts-finder --replicas=0

sleep 1800  # Wait 30 minutes

echo "Step 2 complete. Checking job queues..."
queue_size=$(kubectl -n parts-finder exec -it redis-client -- redis-cli LLEN bull:data-sync:wait)
if [ $queue_size -gt 100 ]; then
  echo "WARNING: Queue building up ($queue_size jobs). Scaling back up."
  kubectl scale deployment data-sync-worker -n parts-finder --replicas=2
fi

# Step 3: Evaluate node scaling (only if confident)
read -p "Proceed with node scaling? This is more impactful. (y/n) " confirm
if [ "$confirm" = "y" ]; then
  echo "Step 3: Scaling down cluster nodes..."
  eksctl scale nodegroup --cluster=parts-finder-prod --name=workers --nodes=6 --nodes-min=3
  
  sleep 1800  # Wait 30 minutes for stabilization
  
  echo "Step 3 complete. Monitoring pod scheduling..."
  pending_pods=$(kubectl get pods -n parts-finder --field-selector=status.phase=Pending --no-headers | wc -l)
  if [ $pending_pods -gt 0 ]; then
    echo "WARNING: $pending_pods pods pending. Scaling back up nodes."
    eksctl scale nodegroup --cluster=parts-finder-prod --name=workers --nodes=9
  fi
fi

echo "Scale-down process complete. Continue monitoring for 24 hours."
```

---

## Verification Steps

### After Scaling Down

#### 1. Service Health Verification
```bash
# Check all services responding
echo "Health check all endpoints..."
for endpoint in \
  "https://api.partsfinder.com/health" \
  "https://api.partsfinder.com/leads/health" \
  "https://api.partsfinder.com/deals/health" \
  "https://api.partsfinder.com/users/health";
do
  curl -f -s $endpoint > /dev/null && echo "✓ $endpoint" || echo "✗ $endpoint"
done

# Verify pod distribution (should be evenly distributed)
kubectl get pods -n parts-finder -o wide | awk '{print $7}' | sort | uniq -c
```

#### 2. Performance Metrics Validation
```bash
# Check response times
echo "Performance metrics:"
curl -s https://api.partsfinder.com/metrics | grep "http_request_duration"

# Database connection pool
echo "Database connections:"
kubectl exec -it postgres-primary-0 -n parts-finder -- \
  psql -c "SELECT count(*) as total_connections FROM pg_stat_activity;"

# Queue depths
echo "Background job queues:"
for queue in email notification data-sync; do
  size=$(kubectl -n parts-finder exec -it redis-client -- redis-cli LLEN bull:$queue:wait)
  echo "$queue: $size jobs"
done
```

#### 3. Cost Verification
```bash
# Check cost impact
echo "Current AWS costs (last 24 hours):"
aws ce get-cost-and-usage \
  --time-period Start=$(date -d '1 day ago' +%Y-%m-%d),End=$(date +%Y-%m-%d) \
  --granularity DAILY \
  --metrics BlendedCost \
  --group-by Type=DIMENSION,Key=SERVICE \
  --query 'ResultsByTime[0].Groups[?contains(Keys[0], `EKS`) || contains(Keys[0], `RDS`) || contains(Keys[0], `ElastiCache`)]'
```

---

## Rollback Procedures

### Emergency Scale-Up

If scaling down causes performance issues:

```bash
#!/bin/bash
# emergency-scale-up.sh
# Use when scaled-down capacity is insufficient

echo "EMERGENCY SCALE-UP - Monitor for improvement..."

# Immediately scale API services to previous known-good levels
known_good_replicas=(
  "api-service:16"
  "leads-service:12"
  "deals-service:10"
  "users-service:8"
  "products-service:6"
  "search-service:4"
)

for service_spec in "${known_good_replicas[@]}"; do
  IFS=':' read -r service replicas <<< "$service_spec"
  current=$(kubectl get deployment $service -n parts-finder -o=jsonpath='{.spec.replicas}')
  
  if [ $current -lt $replicas ]; then
    echo "Scaling $service from $current to $replicas (emergency)"
    kubectl scale deployment $service -n parts-finder --replicas=$replicas
  fi
done

# Scale up cluster if pods are pending
echo "Checking for pending pods..."
pending_count=$(kubectl get pods -n parts-finder --field-selector=status.phase=Pending --no-headers | wc -l)

if [ $pending_count -gt 5 ]; then
  echo "WARNING: $pending_count pods pending! Scaling cluster..."
  eksctl scale nodegroup --cluster=parts-finder-prod --name=workers --nodes=12 --nodes-max=20
  
  # Wait for nodes
  echo "Waiting for new nodes..."
  sleep 300
fi

echo "Emergency scale-up complete. Continue monitoring."
```

---

## Post-Scale-Down Monitoring

### Monitoring Schedule

#### First 2 Hours (Every 15 minutes)
- Check response times and error rates
- Monitor pod restarts and crashes
- Verify user experience via synthetic monitoring

#### First 24 Hours (Every 2 hours)
- Review performance metrics
- Check queue depths and processing rates
- Monitor database connection usage
- Scan error logs for new issues

#### First Week (Daily)
- Review daily cost reports
- Analyze user experience metrics
- Check capacity headroom vs. peak usage
- Document any capacity-related issues

#### Ongoing (Weekly)
- Review weekly cost trends
- Analyze seasonal patterns
- Plan for upcoming events/campaigns
- Update scaling thresholds based on learnings

---

## Automated Scale-Down

### Schedule-Based Scaling

Use Kubernetes CronJobs or external schedulers:

```yaml
# scale-down-cronjob.yaml
apiVersion: batch/v1
kind: CronJob
metadata:
  name: scale-down-off-hours
  namespace: kube-system
spec:
  schedule: "0 19 * * 1-5"  # 7 PM on weekdays
  jobTemplate:
    spec:
      template:
        spec:
          serviceAccountName: scaler-sa
          containers:
          - name: scaler
            image: bitnami/kubectl:latest
            command:
            - /bin/bash
            - -c
            - |
              # Scale down feature flags
              kubectl patch configmap scaling-config -n parts-finder \
                --patch '{"data":{"aggressive_scaling":"true"}}'
              
              # Scale workers to minimum
              kubectl scale deployment -n parts-finder -l tier=worker --replicas=1
              
              # Notify slack
              curl -X POST -H 'Content-type: application/json' \
                --data '{"text":"✅ Staging environment scaled down for off-hours"}' \
                $SLACK_WEBHOOK
          restartPolicy: OnFailure
```

---

## Cost Optimization Best Practices

### 1. Right-Sizing
- Regularly review actual usage vs. allocated resources
- Use tools like Kubernetes Resource Recommender
- Monitor pod resource requests vs. actual usage

### 2. Spot Instances
- Use spot instances for non-critical workloads
- Implement checkpointing for long-running jobs
- Mix on-demand and spot for cost/availability balance

### 3. Reserved Capacity
- Purchase Reserved Instances for predictable baselines
- Use Savings Plans for flexible compute savings
- Review utilization before purchase

### 4. Storage Optimization
- Lifecycle policies for old logs and backups
- Compress infrequently accessed data
- Use appropriate storage tiers

### 5. Regional Optimization
- Consider region pricing differences for dev/staging
- Use regions closer to users (reduces latency)
- Consolidate resources where possible

---

## Additional Resources

- [AWS Cost Optimization](https://aws.amazon.com/blogs/aws-cost-management/)
- [Kubernetes Resource Management](https://kubernetes.io/docs/concepts/configuration/manage-resources-containers/)
- [EKS Cost Monitoring](https://docs.aws.amazon.com/eks/latest/userguide/cost-monitoring.html)
- [Emergency Procedures](../incidents/P1-OUTAGE.md)
- [Scaling Up Runbook](./SCALING-UP.md)

---

## Change Log

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0 | 2025-01-22 | DevOps Team | Initial runbook creation |