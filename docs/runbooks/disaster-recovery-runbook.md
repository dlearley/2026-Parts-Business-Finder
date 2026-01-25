# Disaster Recovery Runbook

## Overview
This runbook provides step-by-step procedures for recovering from various disaster scenarios. It covers database failover, service recovery, data restoration, and network failure scenarios.

## Table of Contents
1. [Disaster Recovery Overview](#disaster-recovery-overview)
2. [Recovery Objectives](#recovery-objectives)
3. [Database Failover](#database-failover)
4. [Regional Failover](#regional-failover)
5. [Service Recovery](#service-recovery)
6. [Data Recovery](#data-recovery)
7. [Network Failure Recovery](#network-failure-recovery)
8. [Communication Procedures](#communication-procedures)
9. [Recovery Verification](#recovery-verification)
10. [Post-Recovery Actions](#post-recovery-actions)
11. [Contact Information](#contact-information)

---

## Disaster Recovery Overview

### RTO/RPO Targets
| Scenario | RTO (Recovery Time Objective) | RPO (Recovery Point Objective) |
|----------|-------------------------------|--------------------------------|
| Database Failover | < 5 minutes | 0 seconds (synchronous replication) |
| Regional Failover | < 10 minutes | < 1 minute |
| Service Recovery | < 2 minutes | 0 seconds (stateless) |
| Data Recovery (from backup) | < 4 hours | < 15 minutes |
| Network Failure | < 5 minutes | 0 seconds |

### Recovery Priorities
1. **Critical:** User data, financial transactions
2. **High:** Application availability, API uptime
3. **Medium:** Analytics, logging
4. **Low:** Non-critical features, admin functions

---

## Database Failover

### Scenario: Primary Database Failure

### Immediate Actions
1. **Verify Failure**
```bash
# Check primary database status
kubectl exec -n database postgres-primary-0 -c postgres -- pg_isready -U partsfinder

# Check logs
kubectl logs -n database postgres-primary-0 -c postgres --tail=100
```

2. **Declare Incident**
- Notify on-call team via PagerDuty
- Create incident ticket
- Update status page

3. **Execute Automated Failover**
```bash
# Run failover script
./disaster-recovery/scripts/database-failover.sh
```

### Manual Failover Procedure (if automation fails)

#### Step 1: Stop Primary
```bash
# Stop PostgreSQL on primary
kubectl exec -n database postgres-primary-0 -c postgres -- pg_ctl stop -m fast

# Scale primary deployment to 0
kubectl scale statefulset postgres-primary -n database --replicas=0
```

#### Step 2: Promote Replica
```bash
# Promote replica to primary
kubectl exec -n database postgres-replica-0 -c postgres -- \
  pg_ctl promote -D /var/lib/postgresql/data/pgdata

# Wait for promotion
sleep 30
```

#### Step 3: Update Application Configuration
```bash
# Update ConfigMap with new primary
kubectl patch configmap parts-finder-config -n parts-finder \
  -p '{"data":{"DATABASE_URL":"postgresql://partsfinder:password@postgres-replica:5432/partsfinder"}}'

# Restart application pods
kubectl rollout restart deployment/parts-finder -n parts-finder
```

#### Step 4: Verify Failover
```bash
# Check new primary
kubectl exec -n database postgres-replica-0 -c postgres -- \
  pg_isready -U partsfinder

# Test database connection from application
kubectl exec -n parts-finder $(kubectl get pod -n parts-finder -l app=parts-finder -o jsonpath='{.items[0].metadata.name}') -- \
  pg_isready -h postgres-replica -U partsfinder
```

#### Step 5: Test Write Operations
```bash
# Insert test record
kubectl exec -n database postgres-replica-0 -c postgres -- \
  psql -U partsfinder -d partsfinder -c "INSERT INTO failover_test (timestamp, status) VALUES (NOW(), 'manual-failover');"
```

### Recovery Time Monitoring
- Start timer: Time of primary failure detection
- End timer: Time of first successful write operation
- Target: < 5 minutes total

### Post-Failover Actions
1. Monitor database performance for 1 hour
2. Check for replication lag (when new replica is created)
3. Verify application metrics
4. Document failover time and issues encountered

---

## Regional Failover

### Scenario: Entire Region Failure

### Immediate Actions

#### Step 1: Verify Region Failure
```bash
# Check cluster health in primary region
kubectl cluster-info

# Check node status
kubectl get nodes
```

#### Step 2: Activate Backup Region
```bash
# Update DNS to point to backup region
./disaster-recovery/scripts/update-dns.sh backup-region

# Verify DNS propagation
dig api.partsfinder.com

# Check backup region services
kubectl get all --context=backup-region -n parts-finder
```

#### Step 3: Verify Data Replication
```bash
# Check replication lag from backup region
kubectl exec -n database postgres-primary-0 -c postgres -- \
  psql -U partsfinder -d partsfinder -c "SELECT NOW(), pg_last_xact_replay_timestamp();"
```

#### Step 4: Scale Up Backup Region
```bash
# Scale up application
kubectl scale deployment/parts-finder --context=backup-region -n parts-finder --replicas=10

# Scale up database (if needed)
kubectl scale statefulset postgres-primary --context=backup-region -n database --replicas=3
```

#### Step 5: Verify Services
```bash
# Run health checks
curl https://api.partsfinder.com/health

# Run smoke tests
./performance-testing/scripts/run-smoke-tests.sh
```

### Failback Procedure (when primary region recovers)

#### Step 1: Verify Primary Region Recovery
```bash
# Check cluster health
kubectl cluster-info --context=primary-region

# Verify all nodes ready
kubectl get nodes --context=primary-region
```

#### Step 2: Sync Data to Primary
```bash
# Ensure replication catches up
./disaster-recovery/scripts/sync-database.sh primary-region

# Verify data consistency
./disaster-recovery/scripts/verify-data-consistency.sh
```

#### Step 3: Perform Gradual Cutover
```bash
# Update DNS with low TTL (60s)
./disaster-recovery/scripts/update-dns.sh primary-region --ttl 60

# Monitor for 30 minutes before full cutover
```

#### Step 4: Scale Down Backup Region (after successful cutover)
```bash
# Reduce backup region to standby
kubectl scale deployment/parts-finder --context=backup-region -n parts-finder --replicas=2
```

---

## Service Recovery

### Scenario: Critical Service Failure

### Immediate Actions

#### Step 1: Detect Failure
```bash
# Check service health
kubectl get pods -n parts-finder

# Check pod logs
kubectl logs -n parts-finder -l app=parts-finder --tail=100

# Check events
kubectl get events -n parts-finder --sort-by='.lastTimestamp'
```

#### Step 2: Determine Failure Type
- **Pod Crash LoopBackOff:** Application error
- **Pod Pending:** Resource/scheduling issue
- **Pod Not Ready:** Health check failure
- **Service Not Routing:** Network/service issue

#### Step 3: Execute Recovery Based on Type

**For Pod Crash LoopBackOff:**
```bash
# Get pod logs
kubectl logs <pod-name> -n parts-finder --previous

# Describe pod for details
kubectl describe pod <pod-name> -n parts-finder

# If resource issue: Increase limits
kubectl set resources deployment/parts-finder \
  --limits=cpu=4,memory=4Gi \
  --requests=cpu=1,memory=1Gi \
  -n parts-finder
```

**For Pod Pending:**
```bash
# Check node resources
kubectl describe nodes | grep -A 5 "Allocated resources"

# Scale down other workloads if needed
kubectl scale deployment other-service -n other-namespace --replicas=0
```

**For Health Check Failures:**
```bash
# Increase timeout thresholds
kubectl patch deployment parts-finder -n parts-finder -p '{"spec":{"template":{"spec":{"containers":[{"name":"parts-finder","livenessProbe":{"timeoutSeconds":10}}]}}}}'

# Or temporarily disable health check
kubectl patch deployment parts-finder -n parts-finder --type='json' -p='[{"op": "remove", "path": "/spec/template/spec/containers/0/livenessProbe"}]'
```

#### Step 4: Restart Failed Service
```bash
# Rollout restart
kubectl rollout restart deployment/parts-finder -n parts-finder

# Or scale down and up
kubectl scale deployment/parts-finder -n parts-finder --replicas=0
sleep 10
kubectl scale deployment/parts-finder -n parts-finder --replicas=5
```

#### Step 5: Verify Recovery
```bash
# Check pod status
kubectl get pods -n parts-finder

# Check service health
kubectl exec -n parts-finder $(kubectl get pod -n parts-finder -l app=parts-finder -o jsonpath='{.items[0].metadata.name}') -- \
  wget -qO- http://localhost:8080/health
```

### Circuit Breaker Recovery

If circuit breaker is activated:

```bash
# Check circuit breaker state
curl http://api.partsfinder.com/circuit-breaker/status

# Reset circuit breaker (after fixing root cause)
curl -X POST http://api.partsfinder.com/circuit-breaker/reset

# Or reset via ConfigMap
kubectl patch configmap parts-finder-config -n parts-finder \
  -p '{"data":{"CIRCUIT_BREAKER_STATE":"CLOSED"}}'
```

---

## Data Recovery

### Scenario: Data Corruption or Accidental Deletion

### Immediate Actions

#### Step 1: Stop Writes to Affected Systems
```bash
# Scale down application to prevent further writes
kubectl scale deployment/parts-finder -n parts-finder --replicas=0

# Or put into read-only mode via ConfigMap
kubectl patch configmap parts-finder-config -n parts-finder \
  -p '{"data":{"READ_ONLY":"true"}}'
```

#### Step 2: Assess Damage
```bash
# Identify affected tables
kubectl exec -n database postgres-primary-0 -c postgres -- \
  psql -U partsfinder -d partsfinder -c "SELECT COUNT(*) FROM parts;"

# Check for corrupted data
kubectl exec -n database postgres-primary-0 -c postgres -- \
  psql -U partsfinder -d partsfinder -c "SELECT * FROM parts WHERE id IS NULL;"
```

#### Step 3: Choose Recovery Method

**Option A: Point-in-Time Recovery (PITR)**
```bash
# Identify recovery point
./disaster-recovery/scripts/find-recovery-point.sh --timestamp "2025-01-25 14:30:00"

# Execute PITR
./disaster-recovery/scripts/pitr-restore.sh --target-time "2025-01-25 14:30:00"
```

**Option B: Full Backup Restore**
```bash
# List available backups
./disaster-recovery/scripts/list-backups.sh

# Restore from latest backup
./disaster-recovery/scripts/restore-backup.sh --backup-id latest
```

**Option C: Selective Restore**
```bash
# Restore specific table from backup
./disaster-recovery/scripts/restore-table.sh --table parts --backup-id latest
```

#### Step 4: Execute Restore
```bash
# Example: Full backup restore
# Stop PostgreSQL
kubectl exec -n database postgres-primary-0 -c postgres -- pg_ctl stop -m fast

# Restore backup
kubectl cp /backups/latest_backup.sql postgres-primary-0:/tmp/restore.sql -n database

# Start PostgreSQL and restore
kubectl exec -n database postgres-primary-0 -c postgres -- \
  bash -c "pg_ctl start && psql -U partsfinder -d partsfinder < /tmp/restore.sql"
```

#### Step 5: Verify Data Integrity
```bash
# Check record counts
kubectl exec -n database postgres-primary-0 -c postgres -- \
  psql -U partsfinder -d partsfinder -c "SELECT COUNT(*) FROM parts;"

# Run data validation scripts
./disaster-recovery/scripts/validate-data.sh
```

#### Step 6: Resume Operations
```bash
# Remove read-only mode
kubectl patch configmap parts-finder-config -n parts-finder \
  --type=json -p='[{"op": "remove", "path": "/data/READ_ONLY"}]'

# Scale up application
kubectl scale deployment/parts-finder -n parts-finder --replicas=5
```

### Backup Verification

Regular backup verification should be performed weekly:

```bash
# Run automated backup verification
./disaster-recovery/scripts/verify-backup.sh --backup-id latest

# Manual verification:
# 1. Restore to test environment
# 2. Run query tests
# 3. Check data consistency
# 4. Verify indexes
# 5. Test application connectivity
```

---

## Network Failure Recovery

### Scenario: Network Partition or Connectivity Issues

### Immediate Actions

#### Step 1: Identify Network Issue
```bash
# Check pod connectivity
kubectl exec -n parts-finder <pod-name> -- ping postgres-primary.database.svc.cluster.local

# Check service connectivity
kubectl exec -n parts-finder <pod-name> -- wget -qO- http://postgres-primary:5432

# Check network policies
kubectl get networkpolicies -A
```

#### Step 2: Check Network Policies
```bash
# List network policies
kubectl get networkpolicies -n parts-finder

# Check if policies block required traffic
kubectl describe networkpolicy parts-finder-netpol -n parts-finder
```

#### Step 3: Temporarily Relax Network Policies (if needed)
```bash
# Create permissive network policy for debugging
kubectl apply -f - <<EOF
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: allow-all-debug
  namespace: parts-finder
spec:
  podSelector: {}
  policyTypes:
  - Ingress
  - Egress
  ingress:
  - {}
  egress:
  - {}
EOF
```

#### Step 4: Restart Affected Pods
```bash
# Restart pods with connectivity issues
kubectl rollout restart deployment/parts-finder -n parts-finder
```

#### Step 5: Verify Connectivity
```bash
# Test all required connections
./disaster-recovery/scripts/test-connectivity.sh
```

### DNS Resolution Issues

#### Step 1: Check DNS
```bash
# Test DNS resolution from pod
kubectl exec -n parts-finder <pod-name> -- nslookup postgres-primary

# Check CoreDNS logs
kubectl logs -n kube-system -l k8s-app=kube-dns
```

#### Step 2: Restart CoreDNS (if needed)
```bash
kubectl rollout restart deployment/coredns -n kube-system
```

---

## Communication Procedures

### Incident Declaration

**Severity Levels:**
- **SEV1:** Complete service outage, critical production impact
- **SEV2:** Major service degradation, significant production impact
- **SEV3:** Minor service degradation, limited production impact
- **SEV4:** Cosmetic issues, no production impact

### Communication Channels

**SEV1:**
- PagerDuty to all on-call engineers
- Slack: #incidents
- Email: exec@company.com
- Status page update immediately

**SEV2:**
- PagerDuty to on-call engineer
- Slack: #incidents
- Email: eng@company.com
- Status page update within 15 minutes

**SEV3/SEV4:**
- Slack: #incidents
- Email: eng@company.com
- Status page update as needed

### Incident Updates

**Update Frequency:**
- SEV1: Every 30 minutes
- SEV2: Every 60 minutes
- SEV3/SEV4: Every 2 hours

**Update Template:**
```
INCIDENT UPDATE - [SEV1/2/3/4]

Service: Parts Finder API
Status: [Investigating/Identified/Monitoring/Resolved]

Description: [Brief description of current status]

Impact: [Number of affected users, functionality impacted]

Next Update: [Time of next scheduled update]
```

---

## Recovery Verification

### Post-Recovery Checklist

#### Database Verification
- [ ] Primary database healthy
- [ ] Replicas synchronized
- [ ] Replication lag < 10 seconds
- [ ] Data consistency verified
- [ ] Write operations working

#### Application Verification
- [ ] All pods running and ready
- [ ] Health checks passing
- [ ] API endpoints responding
- [ ] Authentication working
- [ ] Database connections healthy
- [ ] Cache connections healthy

#### Performance Verification
- [ ] Response times within SLA
- [ ] Error rates < 1%
- [ ] Throughput at expected levels
- [ ] Resource utilization normal

#### Monitoring Verification
- [ ] Metrics being collected
- [ ] Dashboards updating
- [ ] Alerts firing correctly
- [ ] Logs being ingested

### Smoke Tests
```bash
# Run full smoke test suite
./performance-testing/scripts/run-smoke-tests.sh
```

---

## Post-Recovery Actions

### Immediate Actions (within 1 hour)
1. Close incident ticket
2. Send final incident update
3. Update status page to "Operational"
4. Notify stakeholders

### Follow-up Actions (within 24 hours)
1. Conduct post-incident review (PIR)
2. Document root cause analysis
3. Identify and implement fixes
3. Update runbooks if needed
4. Schedule follow-up actions

### PIR Template
```
Post-Incident Review

Incident: [Title]
Date: [Date]
Duration: [X hours Y minutes]
Impact: [Description]

Timeline:
- [Time]: Event 1
- [Time]: Event 2
...

Root Cause:
[Description of root cause]

Resolution:
[Description of resolution]

Lessons Learned:
1. [Lesson 1]
2. [Lesson 2]
...

Action Items:
- [ ] Action item 1 - Owner - Due date
- [ ] Action item 2 - Owner - Due date
...
```

---

## Contact Information

### Primary Contacts
- **On-Call Engineer:** +1-555-XXXX (PagerDuty)
- **DevOps Lead:** devops@company.com
- **Database Administrator:** dba@company.com
- **Platform Engineer:** platform@company.com

### Escalation Path
1. **Level 1:** On-call engineer
2. **Level 2:** Engineering manager (after 30 minutes)
3. **Level 3:** CTO (after 60 minutes)

### Emergency Contacts
- **Executive Team:** exec@company.com
- **PR/Communications:** pr@company.com
- **Legal:** legal@company.com

---

## Appendix

### Recovery Scripts Location
- Database failover: `/disaster-recovery/scripts/database-failover.sh`
- Service recovery: `/disaster-recovery/scripts/service-recovery.sh`
- Data recovery: `/disaster-recovery/scripts/data-recovery.sh`
- Network recovery: `/disaster-recovery/scripts/network-recovery.sh`

### Useful Commands

```bash
# Check database replication status
kubectl exec -n database postgres-replica-0 -c postgres -- \
  psql -U partsfinder -d partsfinder -c "SELECT * FROM pg_stat_replication;"

# Check database size
kubectl exec -n database postgres-primary-0 -c postgres -- \
  psql -U partsfinder -d partsfinder -c "SELECT pg_size_pretty(pg_database_size('partsfinder'));"

# Check connection count
kubectl exec -n database postgres-primary-0 -c postgres -- \
  psql -U partsfinder -d partsfinder -c "SELECT count(*) FROM pg_stat_activity;"

# Check slow queries
kubectl exec -n database postgres-primary-0 -c postgres -- \
  psql -U partsfinder -d partsfinder -c "SELECT * FROM pg_stat_statements ORDER BY mean_exec_time DESC LIMIT 10;"

# Force pod eviction
kubectl cordon <node-name>
kubectl drain <node-name> --ignore-daemonsets --delete-emptydir-data

# Restart all pods in namespace
kubectl delete pods --all -n parts-finder
```

---

**Document Version:** 1.0
**Last Updated:** 2025-01-25
**Next Review:** 2025-07-25
**Test Schedule:** Quarterly
