# Region Failover Runbook

## Overview

This runbook describes procedures for failing over the Parts Business Finder platform from the primary region (us-east-1) to the secondary region (us-west-2).

## When to Failover

- Primary region completely unavailable
- AWS us-east-1 outage confirmed
- Network connectivity loss to primary region
- Natural disaster affecting primary region datacenter

## Prerequisites

- [ ] AWS CLI configured with multi-region access
- [ ] Access to Route53 for DNS management
- [ ] Access to both regional Kubernetes clusters
- [ ] Secondary region infrastructure pre-provisioned
- [ ] Database replication healthy

## Architecture Overview

```
                        ┌───────────────────┐
                        │   Route 53 DNS    │
                        │  (Health Checks)  │
                        └─────────┬─────────┘
                                  │
              ┌───────────────────┼───────────────────┐
              │                   │                   │
              ▼                   │                   ▼
   ┌──────────────────┐          │        ┌──────────────────┐
   │  US-EAST-1       │          │        │  US-WEST-2       │
   │  (PRIMARY)       │ ◀────────┘        │  (SECONDARY)     │
   │                  │                   │                  │
   │  EKS + RDS + Redis                   │  EKS + RDS + Redis
   │  (Active)        │                   │  (Standby)       │
   └──────────────────┘                   └──────────────────┘
              │                                     │
              └─────────────┬─────────────────────┘
                            │
                    Replication
```

## Automatic Failover

Route53 health checks automatically failover DNS when primary becomes unhealthy:

```yaml
Health Check Configuration:
  Type: HTTPS
  Endpoint: https://api.parts-finder.com/health
  Interval: 10 seconds
  Failure Threshold: 3
  
  Primary Record:
    Region: us-east-1
    Failover: PRIMARY
    
  Secondary Record:
    Region: us-west-2
    Failover: SECONDARY
```

**Automatic Failover Time**: 30-60 seconds after health check failure

## Manual Failover Procedure

### Step 1: Assess Primary Region Status

```bash
# Check primary region services
kubectl --context us-east-1 get pods -n production

# Check primary database
aws rds describe-db-instances --region us-east-1 \
  --db-instance-identifier parts-finder-primary \
  --query 'DBInstances[0].DBInstanceStatus'

# Check AWS status
curl -s https://status.aws.amazon.com/data.json | jq '.archive[] | select(.service_name == "ec2-us-east-1")'
```

**Decision**: Is primary region unrecoverable?
- Yes → Proceed with failover
- No → Wait for primary recovery

### Step 2: Verify Secondary Region Ready

```bash
# Check secondary region services
kubectl --context us-west-2 get pods -n production

# Check secondary database replication lag
aws rds describe-db-instances --region us-west-2 \
  --db-instance-identifier parts-finder-replica \
  --query 'DBInstances[0].StatusInfos'

# Should show: ReplicaLag < 60 seconds

# Check Redis replication
redis-cli -h redis.us-west-2.parts-finder.internal INFO replication
```

### Step 3: Communicate Failover

```bash
/slack-notify #incidents "Initiating region failover from us-east-1 to us-west-2"
```

**Message Template**:
```
🔄 REGION FAILOVER INITIATED

From: us-east-1 (Primary)
To: us-west-2 (Secondary)
Reason: [AWS outage / Network issue / etc.]
Expected Duration: 10-15 minutes
Lead: @your-name

Updates will be posted every 5 minutes.
```

### Step 4: Promote Secondary Database

```bash
# Promote RDS read replica to primary
aws rds promote-read-replica \
  --region us-west-2 \
  --db-instance-identifier parts-finder-replica

# Monitor promotion (takes 5-10 minutes)
watch -n 10 'aws rds describe-db-instances --region us-west-2 --db-instance-identifier parts-finder-replica --query "DBInstances[0].DBInstanceStatus"'

# Verify promotion complete
# Status should change from "available" → "modifying" → "available"
```

### Step 5: Update Application Configuration (if needed)

```bash
# Update database endpoint in secondary region
kubectl --context us-west-2 set env deployment/parts-api -n production \
  DATABASE_HOST=parts-finder-replica.xxxxx.us-west-2.rds.amazonaws.com

# Restart pods to pick up new configuration
kubectl --context us-west-2 rollout restart deployment/parts-api -n production
```

### Step 6: Switch DNS Traffic

```bash
# If automatic failover hasn't triggered, manually update Route53

# Option A: Force health check failure
aws route53 update-health-check \
  --health-check-id xxxxxxxx \
  --disabled

# Option B: Manually update DNS records
./scripts/disaster-recovery/switch-dns.sh us-west-2

# Verify DNS propagation
dig api.parts-finder.com +short
# Should return us-west-2 endpoint
```

### Step 7: Verify Failover Success

```bash
# Check API availability
curl -s https://api.parts-finder.com/health | jq .

# Check from multiple locations
./scripts/monitoring/check-global-availability.sh

# Run smoke tests
./scripts/tests/smoke-test.sh production-west

# Verify metrics
# Open Grafana: https://grafana.parts-finder.internal
# - Error rate should stabilize
# - Latency may be slightly higher (different region)
```

### Step 8: Scale Secondary Region

```bash
# Ensure sufficient capacity in secondary region
kubectl --context us-west-2 scale deployment/parts-api -n production --replicas=10

# Enable HPA if not already
kubectl --context us-west-2 patch hpa parts-api -n production -p '{"spec":{"maxReplicas":20}}'
```

### Step 9: Communicate Completion

```bash
/slack-notify #incidents "Region failover complete - operating from us-west-2"
```

**Message Template**:
```
✅ REGION FAILOVER COMPLETE

Active Region: us-west-2
Status: All services operational
Duration: X minutes
Data Loss: [None / X minutes of transactions]

Monitoring: Performance may be slightly impacted due to geographic distance.
Next Steps: Planning return to primary region when available.
```

## Failback Procedure (Return to Primary)

### Step 1: Verify Primary Region Recovery

```bash
# Check AWS status for us-east-1
# Verify services available
kubectl --context us-east-1 get nodes
```

### Step 2: Resync Primary Database

```bash
# Create new replica from current primary (us-west-2)
aws rds create-db-instance-read-replica \
  --region us-east-1 \
  --db-instance-identifier parts-finder-new-primary \
  --source-db-instance-identifier arn:aws:rds:us-west-2:xxxx:db:parts-finder-replica

# Wait for sync to complete
# Replication lag should be 0
```

### Step 3: Schedule Maintenance Window

Failback should be performed during low-traffic period:
- Schedule for Sunday 02:00-06:00 UTC
- Notify customers of planned maintenance

### Step 4: Execute Failback

Follow Steps 4-8 of failover procedure, switching directions:
- Promote us-east-1 database
- Update DNS to us-east-1
- Verify services

## Verification Checklist

- [ ] Secondary database promoted successfully
- [ ] Application connected to new database
- [ ] DNS resolves to secondary region
- [ ] Health checks passing
- [ ] Error rate < 0.1%
- [ ] All critical functionality working
- [ ] Monitoring active for secondary region
- [ ] Team notified of completion

## RTO/RPO Assessment

| Metric | Target | Actual |
|--------|--------|--------|
| RTO | 15 minutes | [MEASURE] |
| RPO | 1 hour | [MEASURE based on replication lag] |
| Data loss | < 1 hour of transactions | [MEASURE] |

## Troubleshooting

### Database Promotion Fails

**Symptom**: Replica promotion stuck or fails

**Resolution**:
```bash
# Check RDS events
aws rds describe-events --source-identifier parts-finder-replica --region us-west-2

# If stuck, may need to force
# Contact AWS support if critical
```

### DNS Not Propagating

**Symptom**: Some users still hitting primary region

**Resolution**:
```bash
# Check TTL and propagation
dig api.parts-finder.com +trace

# Lower TTL if needed (note: takes time to propagate)
aws route53 change-resource-record-sets --hosted-zone-id XXXXX \
  --change-batch '{"Changes":[{"Action":"UPSERT","ResourceRecordSet":{"Name":"api.parts-finder.com","Type":"A","TTL":60,...}}]}'

# CDN cache may need invalidation
aws cloudfront create-invalidation --distribution-id XXXXX --paths "/*"
```

### Application Errors After Failover

**Symptom**: Application errors connecting to services

**Resolution**:
```bash
# Verify all endpoints updated
kubectl --context us-west-2 get configmap app-config -n production -o yaml

# Restart deployments to pick up changes
kubectl --context us-west-2 rollout restart deployment -n production

# Check service discovery
kubectl --context us-west-2 get endpoints -n production
```

## Related Runbooks

- [Database Recovery](database-recovery.md)
- [Incident Response](incident-response.md)
- [Deployment Procedures](deployment-standard.md)
