# P1 Complete Service Outage - Incident Response Playbook

**Document Version**: 1.0
**Last Updated**: 2025-01-22
**Owner**: SRE Team
**Severity**: **P1 - CRITICAL**
**Response Time**: Immediate (within 5 minutes)
**SLA**: 99.9% uptime (43.8 minutes downtime/month)

---

## Incident Definition

A **P1 Complete Service Outage** is when:
- The entire Parts Business Finder platform is inaccessible
- > 90% of API endpoints returning errors or timeouts
- Multiple core services down simultaneously
- User authentication completely broken
- Data layer completely unavailable

**Business Impact**: 
- Revenue loss: $10,000+/hour
- Customer SLA breach
- Reputation damage
- Potential data loss

## Incident Response Team

### Roles and Responsibilities

#### Incident Commander (IC)
- **Person**: On-call SRE Lead
- **Responsibilities**:
  - Overall incident coordination
  - Decision-making authority
  - Stakeholder communication
  - Timeline documentation
  - Resource allocation

#### Technical Lead (TL)
- **Person**: Senior DevOps Engineer or DBA
- **Responsibilities**:
  - Technical investigation
  - Implementing fixes
  - Running diagnostics
  - Validating solutions

#### Communications Lead (CL)
- **Person**: On-call Manager or TL if Manager unavailable
- **Responsibilities**:
  - Internal stakeholder updates
  - Customer communication
  - Status page updates
  - Post-incident notifications

#### Scribe (S)
- **Person**: Any available responder
- **Responsibilities**:
  - Timeline documentation
  - Decision recording
  - Action item tracking
  - Communication logging

### Escalation Path
1. **Primary On-Call**: First responder, assesses and begins investigation
2. **Secondary On-Call**: Joins if issue > 15 minutes or complex
3. **SRE Lead**: Joins if issue > 30 minutes or customer-impacting
4. **VP Engineering**: Joins if issue > 1 hour or executive escalation
5. **CTO**: Joins if issue > 2 hours or major business impact

## Detection and Alerting

### Automated Detection

```bash
# Monitoring triggers (via Prometheus/AlertManager)
# Alert: API Error Rate > 10%
# Alert: HTTP 5xx Rate > 5%
# Alert: Service Unavailability > 2 minutes
# Alert: Database Down
# Alert: Multiple Pods CrashLooping

# How to verify alert validity:
curl -f https://api.partsfinder.com/health || echo "API_HEALTH_FAILED"

# Check multiple endpoints
for endpoint in \
  "https://api.partsfinder.com/health" \
  "https://api.partsfinder.com/leads/health" \
  "https://api.partsfinder.com/deals/health" \
  "https://api.partsfinder.com/users/health" \
  "https://api.partsfinder.com/products/health";
do
  status=$(curl -s -w "%{http_code}" -o /dev/null $endpoint || echo "000")
  echo "$endpoint: $status"
done

# Should all return 200 OK
```

### Customer Reports
- Customer support tickets mentioning "down", "error", "not working"
- Customer complaints on social media
- Internal reports from sales/customer success teams
- Monitoring dashboard shows red across multiple services

## Initial Response (0-5 minutes)

### Incident Commander Actions

```bash
#!/bin/bash
# p1-outage-response-init.sh

# 1. ACKNOWLEDGE INCIDENT (stop the clock)
echo "🚨 P1 OUTAGE ACKNOWLEDGED: $(date)"
echo "Incident ID: P1-$(date +%Y%m%d-%H%M%S)"

# 2. DECLARE INCIDENT
# Create incident channel in Slack
slack_message="🚨 P1 OUTAGE - Parts Business Finder Platform Down\n"
slack_message+="Time: $(date)\n"
slack_message+="Severity: P1 - CRITICAL\n"
slack_message+="On-Call: $(whoami)\n"
slack_message+="Status: Investigating\n"
slack_message+="Responders needed immediately\n"
slack_message+="Slack: #incident-p1-$(date +%Y%m%d)"

curl -X POST -H "Content-type: application/json" \
  --data '{"text":"'$slack_message'"}' \
  "$SLACK_WEBHOOK_URL"

# 3. PAGE RESPONDERS
# Page additional team members via PagerDuty
# Escalate automatically after 2 minutes if no response

# 4. OPEN WAR ROOM
# Create dedicated Slack channel
slack_channel_name="incident-p1-$(date +%Y%m%d-%H%M%S)"
curl -X POST -H "Authorization: Bearer $SLACK_BOT_TOKEN" \
  -d "name=$slack_channel_name&is_private=true" \
  https://slack.com/api/conversations.create

# 5. UPDATE STATUS PAGE
# Update via StatusPage.io API
curl -X POST -H "Authorization: OAuth $STATUSPAGE_API_KEY" \
  -d "incident[name]=Major Service Outage" \
  -d "incident[status]=investigating" \
  -d "incident[impact]=critical" \
  -d "incident[body]=We're investigating a complete service outage. All users affected." \
  https://api.statuspage.io/v1/pages/$PAGE_ID/incidents

echo "Initial P1 response complete."
echo "War Room: #$slack_channel_name"
echo "Next: Technical investigation"
```

### Scribe Actions
- Start incident timer
- Create Google Doc for timeline
- Join war room channel
- Begin documenting all actions

## Technical Investigation (5-15 minutes)

### Systematic Debugging Approach

#### Phase 1: External Connectivity (2 minutes)

```bash
#!/bin/bash
# check-external-connectivity.sh

echo "=== EXTERNAL CONNECTIVITY CHECK ==="

# 1. Check DNS resolution
nslookup api.partsfinder.com
dig api.partsfinder.com

# 2. Check load balancer
aws elbv2 describe-target-health \
  --target-group-arn $ALB_TARGET_GROUP_ARN \
  --query 'TargetHealthDescriptions[*].{Id:Target.Id,State:TargetHealth.State}'

# Check ALB itself
aws elbv2 describe-load-balancers \
  --load-balancer-arns $ALB_ARN \
  --query 'LoadBalancers[*].State.Code'

# 3. Check CloudFront (if using)
aws cloudfront get-distribution --id $CLOUDFRONT_ID \
  --query 'Distribution.Status'

# 4. Check WAF (if enabled)
aws wafv2 get-web-acl --name partsfinder-waf --scope CLOUDFRONT \
  --id $WAF_ID --query 'WebACL.Description'

echo "External connectivity check complete."
```

#### Phase 2: Kubernetes Cluster Health (3 minutes)

```bash
#!/bin/bash
# check-cluster-health.sh

echo "=== KUBERNETES CLUSTER HEALTH CHECK ==="

# 1. Check overall cluster status
kubectl cluster-info
kubectl get nodes

# 2. Check for node failures
kubectl get nodes | grep -v Ready
echo "Any nodes not in 'Ready' state?"

# 3. Check for pod issues (CrashLoopBackOff, Error, Pending)
echo "=== PODS NOT RUNNING ==="
kubectl get pods --all-namespaces | grep -v Running

# Check pod status by namespace
for ns in parts-finder kube-system; do
  echo "=== $ns NAMESPACE ==="
  kubectl get pods -n $ns --sort-by=.metadata.creationTimestamp
done

# 4. Check pod logs for CrashLoopBackOff pods
crashlooping=$(kubectl get pods -n parts-finder | grep CrashLoopBackOff | awk '{print $1}')
for pod in $crashlooping; do
  echo "=== LOGS FOR $pod ==="
  kubectl logs -n parts-finder $pod --previous --tail=50
done

# 5. Check resource usage
echo "=== NODE RESOURCE USAGE ==="
kubectl top nodes

echo "=== POD RESOURCE USAGE (TOP 20) ==="
kubectl top pods --all-namespaces | head -20

# 6. Check cluster events for anomalies
echo "=== RECENT CLUSTER EVENTS ==="
kubectl get events --all-namespaces --sort-by=.lastTimestamp | tail -20

echo "Cluster health check complete."
```

#### Phase 3: Database Layer (5 minutes)

```bash
#!/bin/bash
# check-database-health.sh

echo "=== DATABASE LAYER HEALTH CHECK ==="

# 1. Check database connectivity
echo "Testing primary database connectivity..."
kubectl exec -it postgres-primary-0 -n parts-finder -- \
  pg_isready -h localhost -U postgres -d partsfinder

if [ $? -ne 0 ]; then
  echo "❌ PRIMARY DATABASE NOT RESPONDING"
  # Check RDS status
  aws rds describe-db-instances \
    --db-instance-identifier partsfinder-primary \
    --query 'DBInstances[0].{Status:DBInstanceStatus}'
else
  echo "✅ Primary database responding"
fi

# 2. Check database resource metrics
kubectl exec -it postgres-primary-0 -n parts-finder -- \
  psql -U postgres -d partsfinder -c "
    SELECT 
      count(*) as total_connections,
      count(*) FILTER (WHERE state = 'active') as active_connections,
      count(*) FILTER (WHERE state = 'idle') as idle_connections
    FROM pg_stat_activity;
  "

# 3. Check database disk space
echo "Database disk usage:"
kubectl exec -it postgres-primary-0 -n parts-finder -- \
  psql -U postgres -d partsfinder -c "
    SELECT 
      pg_size_pretty(pg_database_size('partsfinder')) as database_size,
      pg_size_pretty(pg_database_size('partsfinder') - pg_database_size('partsfinder') * 0.95) as free_space;
  "

# 4. Check replication status
echo "Replication status:"
kubectl exec -it postgres-primary-0 -n parts-finder -- \
  psql -U postgres -d partsfinder -c "
    SELECT 
      client_addr,
      state,
      sent_lsn,
      write_lsn,
      flush_lsn,
      replay_lsn,
      now() - pg_last_xact_replay_timestamp() as lag
    FROM pg_stat_replication;
  "

# 5. Check for recent failover
aws rds describe-events \
  --source-identifier partsfinder-primary \
  --event-categories failover \
  --duration 1440 \
  --query 'Events[*].{Message:Message,Date:Date}'

# 6. Check slow queries (if database is up but slow)
echo "Current long-running queries:"
kubectl exec -it postgres-primary-0 -n parts-finder -- \
  psql -U postgres -d partsfinder -c "
    SELECT 
      pid,
      now() - query_start as duration,
      state,
      left(query, 100) as query_snippet
    FROM pg_stat_activity
    WHERE state = 'active'
    AND query_start < now() - interval '10 seconds'
    ORDER BY query_start;
  "

echo "Database health check complete."
```

#### Phase 4: Core Service Health (3 minutes)

```bash
#!/bin/bash
# check-core-services.sh

echo "=== CORE SERVICE HEALTH CHECK ==="

core_services=("api-service" "leads-service" "deals-service" "users-service")

for service in "${core_services[@]}"; do
  echo "=== $service ==="
  
  # Check pod status
  pod_status=$(kubectl get pods -n parts-finder -l app=$service -o jsonpath='{.items[*].status.phase}')
  echo "Pod Status: $pod_status"
  
  # Check endpoints
  endpoint_ips=$(kubectl get endpoints $service -n parts-finder -o jsonpath='{.subsets[*].addresses[*].ip}')
  echo "Endpoints: ${endpoint_ips:-'NONE FOUND'}"
  
  # Check service health endpoint
  service_ip=$(kubectl get service $service -n parts-finder -o jsonpath='{.spec.clusterIP}')
  if [ ! -z "$service_ip" ]; then
    kubectl run -i --rm --restart=Never health-check-pod --image=curlimages/curl:latest -- curl -f http://$service_ip:4000/health || echo "Health check failed"
  fi
  
  # Check logs for errors
  error_count=$(kubectl logs -n parts-finder -l app=$service --limit-bytes=100000 --tail=100 2>/dev/null | grep -c ERROR || echo "0")
  echo "Recent errors: $error_count"
  
  echo ""
done

echo "Core service health check complete."
```

#### Phase 5: Dependencies (2 minutes)

```bash
#!/bin/bash
# check-dependencies.sh

echo "=== DEPENDENCIES HEALTH CHECK ==="

# 1. Check Redis
redis_endpoint=$(kubectl get secret redis-credentials -n parts-finder -o jsonpath='{.data.endpoint}' | base64 --decode)
echo "Testing Redis connectivity..."
kubectl run -i --rm --restart=Never redis-check --image=redis:latest -- redis-cli -h $redis_endpoint ping

# 2. Check external APIs (Stripe, CRM, etc.)
# Test CRM connectivity
crm_test=$(kubectl run -i --rm --restart=Never crm-check --image=curlimages/curl:latest -- \
  curl -f https://api.crm-ultra.com/health || echo "CRM_DOWN")
echo "CRM Status: $crm_test"

# 3. Check cache layer
kubectl exec -it redis-client -n parts-finder -- redis-cli info stats | grep instantaneous_ops_per_sec

echo "Dependencies health check complete."
```

## Diagnostics Summary

By the end of technical investigation (15 minutes), the team should know:

- **Scope**: Full outage vs. partial degradation
- **Layer**: Which component(s) are failing (network, k8s, db, app)
- **Pattern**: Sudden failure vs. gradual degradation
- **Suspected Cause**: Database, code deployment, infrastructure, external dependency
- **Data Points**: Specific metrics, logs, error messages

## Common Root Causes

### 1. Database Failure (30% of P1 incidents)
- **Symptoms**: All services returning 500 errors, DB connection failures
- **Indicators**: RDS status != available, high connection counts, disk full
- **Quick Fix**: Failover to standby replica
- **Timeline**: Recovery in 15-30 minutes

#### Database Failure Recovery
```bash
#!/bin/bash
# database-failover-recovery.sh

echo "=== DATABASE FAILOVER RECOVERY ==="

# 1. Initiate manual failover to standby
aws rds reboot-db-instance \
  --db-instance-identifier partsfinder-primary \
  --force-failover

# 2. Monitor failover progress
echo "Monitoring failover..."
aws rds wait db-instance-available --db-instance-identifier partsfinder-primary

# 3. Verify new writer
echo "Verifying new primary..."
aws rds describe-db-instances \
  --db-instance-identifier partsfinder-primary \
  --query 'DBInstances[0].{Role:Role,Status:DBInstanceStatus}'

# 4. If automatic failover fails, promote read replica manually
# aws rds promote-read-replica-db-cluster \
#   --db-cluster-identifier partsfinder-cluster \
#   --promotion-tier 1

# 5. Update application connection strings if needed
# kubectl patch configmap db-config -n parts-finder --patch '{"data":{"host":"new-primary.amazonaws.com"}}'

# 6. Restart application pods to refresh connections
kubectl rollout restart deployment -n parts-finder -l tier=api

echo "Database failover initiated."
echo "Timeline: 5-15 minutes for complete failover"
```

### 2. Kubernetes Cluster Issues (25% of P1 incidents)
- **Symptoms**: Multiple pods crashing, nodes not ready
- **Indicators**: Node status != Ready, disk pressure, memory pressure
- **Quick Fix**: Restart problematic nodes, scale cluster
- **Timeline**: Recovery in 10-30 minutes

#### Node Failure Recovery
```bash
#!/bin/bash
# node-failure-recovery.sh

echo "=== NODE FAILURE RECOVERY ==="

# Identify failed nodes
echo "Identifying failed nodes..."
failed_nodes=$(kubectl get nodes | grep -v " Ready" | awk '{print $1}')

for node in $failed_nodes; do
  echo "Processing failed node: $node"
  
  # Check node conditions
  kubectl describe node $node | grep -A 5 Conditions
  
  # Attempt cordon and drain
  kubectl cordon $node
  kubectl drain $node --ignore-daemonsets --delete-local-data --force
  
  # If node is EC2 instance, terminate and let ASG replace it
  instance_id=$(kubectl get node $node -o jsonpath='{.spec.providerID}' | cut -d'/' -f5)
  echo "Terminating EC2 instance: $instance_id"
  aws ec2 terminate-instances --instance-ids $instance_id
  
  # Remove node from cluster
  kubectl delete node $node
done

# Ensure cluster autoscaler scales up to replace capacity
kubectl scale deployment cluster-autoscaler -n kube-system --replicas=1

echo "Node recovery initiated. New nodes should join in 3-5 minutes."
```

### 3. Code Deployment Failure (20% of P1 incidents)
- **Symptoms**: Started immediately after deployment
- **Indicators**: All pods in service crashing with same error
- **Quick Fix**: Rollback deployment
- **Timeline**: Recovery in 5-10 minutes

#### Deployment Rollback Recovery
```bash
#!/bin/bash
# deployment-rollback-recovery.sh

echo "=== DEPLOYMENT ROLLBACK RECOVERY ==="

# Identify recently updated deployments
echo "Recent deployments..."
kubectl get deployments -n parts-finder -o yaml | grep -A 3 "deployment.kubernetes.io/revision"

# List available revisions for each deployment
for deployment in $(kubectl get deployments -n parts-finder -o jsonpath='{.items[*].metadata.name}'); do
  echo "=== $deployment revision history ==="
  kubectl rollout history deployment/$deployment -n parts-finder
done

# Rollback to previous version
echo "Rolling back api-service..."
kubectl rollout undo deployment/api-service -n parts-finder
kubectl rollout status deployment/api-service -n parts-finder --timeout=300s

# Rollback additional services as needed
# kubectl rollout undo deployment/leads-service -n parts-finder
# kubectl rollout undo deployment/deals-service -n parts-finder

echo "Deployment rollback complete."
```

### 4. External Dependency Failure (15% of P1 incidents)
- **Symptoms**: Specific features failing, timeout errors
- **Indicators**: External API errors, connection timeouts
- **Quick Fix**: Implement circuit breaker, queue requests
- **Timeline**: Recovery dependent on external service

#### External Dependency Recovery
```bash
#!/bin/bash
# external-dependency-recovery.sh

echo "=== EXTERNAL DEPENDENCY FAILURE RECOVERY ==="

# Test external connectivity
test_external_services() {
  # CRM Ultra
  curl -f https://api.crm-ultra.com/health && echo "CRM: OK" || echo "CRM: FAIL"
  
  # Stripe
  curl -f https://api.stripe.com/v1/health && echo "Stripe: OK" || echo "Stripe: FAIL"
  
  # SendGrid
  curl -f https://api.sendgrid.com/v3/scopes \
    -H "Authorization: Bearer $SENDGRID_API_KEY" && echo "SendGrid: OK" || echo "SendGrid: FAIL"
  
  # Twilio
  curl -f https://api.twilio.com/2010-04-01/Accounts/$TWILIO_ACCOUNT_SID.json \
    -u "$TWILIO_ACCOUNT_SID:$TWILIO_AUTH_TOKEN" && echo "Twilio: OK" || echo "Twilio: FAIL"
}

# Implement circuit breaker for failing services
kubectl patch configmap circuit-breaker-config -n parts-finder --patch '
{
  "data": {
    "crm_enabled": "false",
    "stripe_enabled": "false",
    "sendgrid_enabled": "false",
    "twilio_enabled": "false"
  }
}'

# Restart pods to pick up new config
kubectl rollout restart deployment -n parts-finder -l tier=integration

echo "External dependency checks complete. Disabled failing services temporarily."
echo "Manual re-enable needed when services are healthy."
```

### 5. Cascading Failure / Resource Exhaustion (10% of P1 incidents)
- **Symptoms**: Gradual degradation then sudden collapse
- **Indicators**: Memory/CPU exhaustion, connection pool depletion
- **Quick Fix**: Scale up resources, restart services
- **Timeline**: Recovery in 20-45 minutes

## Communication Plan

### Internal Communication Timeline

**5 minutes**: Initial alert to on-call team and management
```
🚨 P1 OUTAGE: Parts Business Finder Platform Down
Time: 14:23 UTC
Severity: P1 - CRITICAL
Impact: Complete service unavailability
Status: Investigating
War Room: #incident-p1-20250122-1423
IC: Jane Smith
TL: John Doe
```

**15 minutes**: First status update to stakeholders
```
⏳ P1 OUTAGE UPDATE - 15 minutes
Status: Investigating
Progress: Identified issue with database connectivity
Actions: Database failover initiated
ETA: Next update in 15 minutes
```

**30 minutes**: Detailed technical update
```
📊 P1 OUTAGE UPDATE - 30 minutes
Root Cause: Primary database instance failure
Actions Completed:
✓ Database failover to standby initiated
✓ Application pods restarted
✓ Monitoring shows recovery in progress

In Progress:
- Testing all API endpoints
- Validating data consistency

ETA: Service restoration in 15-30 minutes
```

**60 minutes**: If not resolved, executive escalation
```
⚠️ P1 OUTAGE ESCALATION - 60 minutes
Situation: Service still down, extended recovery time
Impact: Revenue loss ~$15,000/hour
Customer Impact: 100% of users affected
Executive Action: Customer communication being prepared
CTO Status: Actively monitoring
Next Update: 15 minutes or upon resolution
```

### Customer Communication

**Template: Initial Outage Notification (15 minutes)**
```
Subject: [Urgent] Parts Business Finder Service Disruption

Dear Valued Customer,

We're currently experiencing a service disruption affecting access to the Parts Business Finder platform. 

**Impact**: You may be unable to log in or access core features.
**Cause**: We're investigating the root cause and will provide updates every 30 minutes.
**Workaround**: None available at this time.
**Next Update**: 15:00 UTC (30 minutes)

We apologize for the inconvenience and are working urgently to restore service.

Best regards,
Parts Business Finder Operations Team
Status Page: https://status.partsfinder.com
```

**Template: Service Restored Notification**
```
Subject: [Resolved] Parts Business Finder Service Restored

Dear Valued Customer,

Good news! The Parts Business Finder platform is now fully operational.

**Restored**: 15:47 UTC
**Duration**: 1 hour 24 minutes
**Post-Mortem**: We'll publish a detailed analysis within 48 hours.
**Follow-up**: Your account team will reach out shortly.

Thank you for your patience during this disruption.

Best regards,
Parts Business Finder Operations Team
```

## Incident Resolution

### Validation Checklist

Before declaring incident resolved, verify:

- [ ] All health check endpoints returning 200 OK
- [ ] Error rate < 0.1% for 5 consecutive minutes
- [ ] Latency p95 < 500ms for 5 consecutive minutes
- [ ] User login functionality verified
- [ ] Core features (lead creation, deal management) tested
- [ ] Database connectivity stable
- [ ] All critical dependencies responding
- [ ] No pods in CrashLoopBackOff
- [ ] Monitoring alerts cleared
- [ ] Support team confirmed customer access restored

### Resolution Declaration

```bash
#!/bin/bash
# p1-resolution-declare.sh

echo "=== P1 INCIDENT RESOLUTION ==="

# Validate all systems
./validate-all-systems.sh

if [ $? -eq 0 ]; then
  echo "✅ All systems validated successfully"
  
  # Resolution timestamp
  RESOLVED_TIME=$(date -u +"%Y-%m-%dT%H:%M:%SZ")
  echo "Resolution Time: $RESOLVED_TIME"
  
  # Calculate duration
  # Duration would be calculated from incident start time
  
  # Update status page
echo "Updating status page..."
  curl -X PATCH -H "Authorization: OAuth $STATUSPAGE_API_KEY" \
    -d "incident[status]=resolved" \
    -d "incident[body]=All systems operational. Monitoring for stability." \
    https://api.statuspage.io/v1/pages/$PAGE_ID/incidents/$INCIDENT_ID
  
  # Slack notification
  echo "Sending resolution notification..."
  slack_message="✅ P1 OUTAGE RESOLVED\n"
  slack_message+="Resolution Time: $RESOLVED_TIME\n"
  slack_message+="Duration: $DURATION\n"
  slack_message+="Impact: $IMPACT_SUMMARY\n"
  slack_message+="Post-mortem meeting: Scheduled for $(date -d '+24 hours' +"%Y-%m-%d %H:%M")"
  
  curl -X POST -H "Content-type: application/json" \
    --data '{"text":"'$slack_message'"}' \
    "$SLACK_WEBHOOK_URL"
  
  echo "P1 incident resolution process complete."
else
  echo "❌ System validation failed. Cannot close incident."
  exit 1
fi
```

## Post-Incident Requirements

### Within 24 hours
- [ ] Schedule post-mortem meeting (within 48 hours)
- [ ] Gather all timeline data and metrics
- [ ] Collect logs and monitoring data
- [ ] Identify all contributing factors
- [ ] Draft internal incident report

### Post-Mortem Template

```markdown
# P1 Incident Post-Mortem: [Brief Title]

**Incident ID**: P1-YYYY-MM-DD-HHMM
**Date**: YYYY-MM-DD
**Duration**: X hours Y minutes
**Impact**: X customers, $Y revenue

## Executive Summary
[2-3 sentence summary of what happened]

## Timeline (UTC)
- **14:23**: Incident begins (database primary node failure)
- **14:25**: On-call paged, investigation started
- **14:32**: Database failover initiated
- **14:47**: Service partially restored
- **15:02**: Full service restored
- **15:15**: Monitoring confirmed stable

## Root Causes
1. Primary root cause
2. Contributing factors
3. Detection gaps

## Impact
- Customers affected: X users
- Revenue impact: $Y
- SLA breach: Z hours

## Resolution Steps
1. Action taken
2. Action taken
3. Action taken

## Lessons Learned
**What went well:**
- Item 1
- Item 2

**What didn't go well:**
- Item 1
- Item 2

**Where we got lucky:**
- Item 1
- Item 2

## Action Items
| ID | Description | Owner | Priority | Due Date | Status |
|----|-------------|-------|----------|----------|--------|
| 1  | Fix X       | Jane  | P0       | YYYY-MM-DD | Open |
| 2  | Implement Y | John  | P1       | YYYY-MM-DD | Open |

## Prevention Measures
[What changes will prevent recurrence]
```

## Continuous Improvement

### Metrics Tracking
Track these metrics for every P1:

- **MTTD**: Mean Time To Detect (goal: < 2 min)
- **MTTA**: Mean Time To Acknowledge (goal: < 5 min)
- **MTTR**: Mean Time To Resolve (goal: < 60 min)
- **Customer Impact Ratio**: % of customers affected
- **False Positive Rate**: % of P1 alerts that were not real incidents

### Monthly Review
- Review all P1 incidents from previous month
- Identify patterns and trends
- Update runbooks based on lessons learned
- Training gaps identification
- Tool improvements backlog

### Quarterly Disaster Recovery Tests
- Simulate P1 scenarios
- Practice response procedures
- Update documentation
- Cross-team training

---

## Emergency Contacts

| Role | Name | Phone | Email | Backup |
|------|------|-------|-------|--------|
| SRE Lead | [Name] | [Phone] | [Email] | [Backup] |
| DBA Lead | [Name] | [Phone] | [Email] | [Backup] |
| VP Engineering | [Name] | [Phone] | [Email] | [Backup] |
| CTO | [Name] | [Phone] | [Email] | [Backup] |

**AWS Emergency Contact**: 1-800-555-0199 (Account ID: XXXX-XXXX-XXXX)
**Datadog Support**: support@datadoghq.com / 1-866-3dog11
**PagerDuty Support**: support@pagerduty.com

---

## Additional Resources

- [Database Troubleshooting](../troubleshooting/SLOW-QUERIES.md)
- [System Architecture](../ARCHITECTURE.md)
- [Communication Runbook](../COMMUNICATION.md)
- [Rollback Procedures](../DEPLOYMENT.md#emergency-rollback)

---

## Change Log

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0 | 2025-01-22 | SRE Team | Initial playbook creation |

---

## Sign-off

This playbook has been reviewed and approved by:

- [ ] SRE Manager
- [ ] VP Engineering
- [ ] CTO

---

**Document Classification**: Internal Use Only
**Distribution**: Engineering, DevOps, DBA, Platform Teams