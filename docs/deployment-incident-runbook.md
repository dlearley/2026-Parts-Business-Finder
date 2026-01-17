# Deployment Incident Runbook

## Overview

This runbook provides step-by-step procedures for handling incidents that occur during deployments of the Parts Finder Platform. It covers common scenarios, diagnostic steps, and resolution procedures.

## Table of Contents

1. [Incident Response Overview](#incident-response-overview)
2. [Critical Deployment Incidents](#critical-deployment-incidents)
3. [Health Check Failures](#health-check-failures)
4. [High Error Rate Incidents](#high-error-rate-incidents)
5. [Deployment Hangs/Timeouts](#deployment-hangstimeouts)
6. [Database Issues](#database-issues)
7. [Service Discovery Problems](#service-discovery-problems)
8. [Resource Exhaustion](#resource-exhaustion)
9. [Communication Templates](#communication-templates)
10. [Recovery Procedures](#recovery-procedures)

## Incident Response Overview

### Response Time Targets

- **Critical (P1):** Immediate response (< 5 minutes)
- **High (P2):** Response within 15 minutes
- **Medium (P3):** Response within 1 hour
- **Low (P4):** Response within 4 hours

### Escalation Matrix

1. **First Response:** On-call DevOps Engineer
2. **Escalation:** Team Lead (after 30 minutes)
3. **Final Escalation:** CTO (after 2 hours)

### Communication Channels

- **Slack:** #deployment-incidents
- **PagerDuty:** Production incidents
- **Email:** devops-team@company.com

## Critical Deployment Incidents

### Scenario: Deployment Health Check Failed

**Priority:** P1 (Critical)  
**Impact:** Service unavailable or severely degraded  
**Response Time:** Immediate

#### Immediate Actions (0-5 minutes)

1. **Assess Impact**
   ```bash
   # Check current service status
   kubectl get deployments -n parts-finder-production -l app=parts-finder-api
   
   # Check if service is responding
   curl -I https://api.parts-finder.com/health
   
   # Check recent errors
   kubectl logs -n parts-finder-production -l app=parts-finder-api --tail=50
   ```

2. **Determine Root Cause**
   - Check pod startup logs
   - Verify resource availability
   - Check dependency services (database, Redis)
   - Review recent configuration changes

3. **Initiate Automatic Rollback** (if configured)
   ```bash
   # Auto-rollback is typically handled by the deployment script
   # Verify rollback initiated
   watch -n 5 'kubectl get deployments -n parts-finder-production'
   ```

#### Recovery Actions (5-30 minutes)

4. **Manual Rollback if Auto-Rollback Failed**
   ```bash
   # Blue-Green rollback
   ./scripts/rollback.sh --strategy blue-green --namespace parts-finder-production
   
   # Canary rollback
   ./scripts/canary-rollback.sh --namespace parts-finder-production
   
   # Rolling deployment rollback
   ./scripts/rollback.sh --deployment parts-finder-api --strategy rolling --namespace parts-finder-production
   ```

5. **Verify Service Recovery**
   ```bash
   # Run health checks
   ./scripts/health-check.sh --namespace parts-finder-production
   
   # Test critical endpoints
   curl https://api.parts-finder.com/health
   curl https://api.parts-finder.com/api/parts
   ```

6. **Communicate Status**
   ```bash
   # Notify team
   ./scripts/send-incident-notification.sh --status "resolved" --message "Service restored via rollback"
   ```

#### Post-Incident (30+ minutes)

7. **Investigation and Documentation**
   - Collect logs and metrics
   - Identify root cause
   - Document resolution steps
   - Update incident report

8. **Prevention Measures**
   - Review deployment procedure
   - Update health checks if needed
   - Improve monitoring

### Scenario: High Error Rate During Deployment

**Priority:** P1 (Critical)  
**Impact:** Service degradation, user errors  
**Response Time:** Immediate

#### Immediate Assessment

1. **Check Current Error Rate**
   ```bash
   # Monitor in real-time
   kubectl logs -n parts-finder-production -l app=parts-finder-api --tail=100 | grep -i error
   
   # Check metrics (if Prometheus available)
   kubectl port-forward svc/prometheus 9090:9090 -n monitoring
   # Visit http://localhost:9090 and query: sum(rate(http_requests_total{status=~"5.."}[5m]))
   ```

2. **Determine Error Sources**
   - Application logs
   - Database connection errors
   - External service failures
   - Resource constraints

#### Auto-Response (if configured)

3. **Canary Auto-Rollback**
   ```bash
   # Auto-rollback typically triggers when error rate > 1%
   # Verify rollback completed
   ./scripts/canary-rollback.sh --namespace parts-finder-production
   ```

#### Manual Intervention

4. **Emergency Actions**
   ```bash
   # If auto-rollback didn't trigger
   ./scripts/rollback.sh --strategy canary --namespace parts-finder-production
   
   # Or switch to stable version
   ./scripts/rollback.sh --deployment parts-finder-api --strategy rolling --namespace parts-finder-production
   ```

5. **Investigation**
   ```bash
   # Collect error logs
   kubectl logs -n parts-finder-production -l app=parts-finder-api --since=1h > error-logs-$(date +%s).log
   
   # Check database connectivity
   kubectl exec -it -n parts-finder-production deployment/parts-finder-api -- psql -h postgres -U postgres -d parts_finder -c "SELECT 1;"
   ```

## Health Check Failures

### Scenario: Readiness Probe Failing

**Symptoms:**
- Pods stuck in ContainerCreating or NotReady state
- Service endpoints not updating
- Deployment not progressing

#### Diagnostic Steps

1. **Check Pod Status**
   ```bash
   # Get detailed pod information
   kubectl describe pods -n parts-finder-production -l app=parts-finder-api
   
   # Check pod events
   kubectl get events -n parts-finder-production --sort-by='.lastTimestamp' | grep -i error
   ```

2. **Check Readiness Probe Configuration**
   ```bash
   # Verify readiness probe settings
   kubectl describe deployment parts-finder-api -n parts-finder-production | grep -A10 readinessProbe
   ```

3. **Test Readiness Endpoint Manually**
   ```bash
   # Get pod name
   POD_NAME=$(kubectl get pods -n parts-finder-production -l app=parts-finder-api -o jsonpath='{.items[0].metadata.name}')
   
   # Test readiness endpoint
   kubectl exec -it $POD_NAME -n parts-finder-production -- curl -f http://localhost:3000/ready
   ```

#### Resolution Steps

4. **Fix Configuration Issues**
   ```bash
   # Update deployment with correct health check paths
   kubectl patch deployment parts-finder-api -n parts-finder-production -p '{
     "spec": {
       "template": {
         "spec": {
           "containers": [{
             "name": "api",
             "readinessProbe": {
               "httpGet": {
                 "path": "/health",
                 "port": 3000
               },
               "initialDelaySeconds": 10,
               "periodSeconds": 5
             }
           }]
         }
       }
     }
   }'
   ```

5. **Wait for Recovery**
   ```bash
   # Monitor pod recovery
   watch -n 5 'kubectl get pods -n parts-finder-production -l app=parts-finder-api'
   ```

### Scenario: Liveness Probe Failing

**Symptoms:**
- Pods restarting repeatedly
- CrashLoopBackOff state
- Service instability

#### Diagnostic Steps

1. **Check Crash Logs**
   ```bash
   # Get previous container logs
   kubectl logs -n parts-finder-production -l app=parts-finder-api --previous
   
   # Check for crash patterns
   kubectl get events -n parts-finder-production --sort-by='.lastTimestamp' | grep CrashLoopBackOff
   ```

2. **Analyze Application Startup**
   ```bash
   # Check if application starts correctly
   kubectl run debug-pod --image=curlimages/curl --rm -it --restart=Never -- \
     curl -f http://parts-finder-api-service.parts-finder-production.svc.cluster.local:3000/health
   ```

#### Resolution Steps

3. **Fix Application Issues**
   - Check environment variables
   - Verify database connectivity
   - Review application logs for startup errors
   - Check resource constraints

4. **Update Liveness Probe**
   ```bash
   # Increase initial delay to allow app to start
   kubectl patch deployment parts-finder-api -n parts-finder-production -p '{
     "spec": {
       "template": {
         "spec": {
           "containers": [{
             "name": "api",
             "livenessProbe": {
               "httpGet": {
                 "path": "/health",
                 "port": 3000
               },
               "initialDelaySeconds": 60,
               "periodSeconds": 30
             }
           }]
         }
       }
     }
   }'
   ```

## Deployment Hangs/Timeouts

### Scenario: Deployment Stuck in Progressing State

**Symptoms:**
- Deployment showing "0/5" replicas ready indefinitely
- Pods in ContainerCreating state
- No progress for > 10 minutes

#### Immediate Actions

1. **Check Deployment Status**
   ```bash
   # Get deployment details
   kubectl describe deployment parts-finder-api -n parts-finder-production
   
   # Check deployment conditions
   kubectl get deployment parts-finder-api -n parts-finder-production -o jsonpath='{.status.conditions}'
   ```

2. **Identify Bottleneck**
   ```bash
   # Check pod creation progress
   kubectl get pods -n parts-finder-production -l app=parts-finder-api
   
   # Check resource availability
   kubectl describe nodes | grep -A5 "Allocated resources"
   
   # Check image pull progress
   kubectl describe pods -n parts-finder-production -l app=parts-finder-api | grep -A10 "Events:"
   ```

#### Resolution Strategies

3. **Image Pull Issues**
   ```bash
   # Check if image exists
   docker manifest inspect parts-finder-api:v1.2.0
   
   # Check registry connectivity
   kubectl run registry-test --image=curlimages/curl --rm -it --restart=Never -- \
     curl -I https://ghcr.io/parts-finder/parts-finder-api:v1.2.0
   ```

4. **Resource Constraints**
   ```bash
   # Check node capacity
   kubectl describe nodes | grep -E "cpu|memory|allocatable"
   
   # Scale deployment down temporarily
   kubectl scale deployment parts-finder-api --replicas=2 -n parts-finder-production
   ```

5. **Force Restart**
   ```bash
   # Force rollout restart
   kubectl rollout restart deployment/parts-finder-api -n parts-finder-production
   
   # Or delete stuck pods
   kubectl delete pods -n parts-finder-production -l app=parts-finder-api --force --grace-period=0
   ```

## Database Issues

### Scenario: Database Migration Failure

**Symptoms:**
- Pods unable to start
- Database connection errors
- Migration timeout errors

#### Immediate Assessment

1. **Check Database Status**
   ```bash
   # Test database connectivity
   kubectl exec -it -n parts-finder-production deployment/parts-finder-api -- \
     psql -h postgres -U postgres -d parts_finder -c "SELECT version();"
   
   # Check database logs
   kubectl logs -n parts-finder-production deployment/postgres --tail=50
   ```

2. **Check Migration Status**
   ```bash
   # Get migration logs
   kubectl logs -n parts-finder-production -l app=parts-finder-api | grep -i migration
   
   # Check migration endpoint
   kubectl exec -it -n parts-finder-production deployment/parts-finder-api -- \
     curl -f http://localhost:3000/api/health/migration
   ```

#### Resolution Steps

3. **Fix Database Issues**
   ```bash
   # Run migration manually
   kubectl exec -it -n parts-finder-production deployment/parts-finder-api -- \
     npm run db:migrate:up
   
   # Or rollback migrations
   ./scripts/rollback-db.sh --migration-version v1.1.0 --namespace parts-finder-production
   ```

4. **Verify Recovery**
   ```bash
   # Test database connectivity
   kubectl exec -it -n parts-finder-production deployment/parts-finder-api -- \
     psql -h postgres -U postgres -d parts_finder -c "SELECT 1;"
   ```

### Scenario: High Database Connection Count

**Symptoms:**
- Database connection pool exhaustion
- Application timeouts
- High latency

#### Monitoring and Response

1. **Check Connection Count**
   ```bash
   # Monitor connections
   kubectl exec -it -n parts-finder-production deployment/postgres -- \
     psql -U postgres -d parts_finder -c "SELECT count(*) FROM pg_stat_activity;"
   ```

2. **Restart Application Connections**
   ```bash
   # Force pod restart to reset connection pool
   kubectl rollout restart deployment/parts-finder-api -n parts-finder-production
   ```

## Service Discovery Problems

### Scenario: Service Endpoints Not Updating

**Symptoms:**
- Old pods still receiving traffic
- New pods not included in service
- Intermittent connectivity issues

#### Diagnostic Steps

1. **Check Service Configuration**
   ```bash
   # Verify service selector
   kubectl describe service parts-finder-api-service -n parts-finder-production
   
   # Check pod labels
   kubectl describe pods -n parts-finder-production -l app=parts-finder-api | grep -A5 Labels
   ```

2. **Check Endpoint Status**
   ```bash
   # Get endpoint details
   kubectl describe endpoints parts-finder-api-service -n parts-finder-production
   ```

#### Resolution

3. **Fix Service Configuration**
   ```bash
   # Update service selector if labels changed
   kubectl patch service parts-finder-api-service -n parts-finder-production -p '{
     "spec": {
       "selector": {
         "app": "parts-finder-api"
       }
     }
   }'
   ```

4. **Restart Service Proxy**
   ```bash
   # Delete endpoint to force refresh
   kubectl delete endpoints parts-finder-api-service -n parts-finder-production
   
   # Service will recreate endpoints automatically
   ```

## Resource Exhaustion

### Scenario: CPU/Memory Pressure

**Symptoms:**
- Pods being OOMKilled
- High CPU utilization
- Slow response times

#### Immediate Response

1. **Identify Resource Issues**
   ```bash
   # Check node resource usage
   kubectl top nodes
   
   # Check pod resource usage
   kubectl top pods -n parts-finder-production -l app=parts-finder-api
   
   # Check for OOMKilled pods
   kubectl get events -n parts-finder-production | grep OOMKilled
   ```

2. **Emergency Resource Allocation**
   ```bash
   # Scale up replicas to distribute load
   kubectl scale deployment parts-finder-api --replicas=10 -n parts-finder-production
   
   # Or scale down to reduce load
   kubectl scale deployment parts-finder-api --replicas=2 -n parts-finder-production
   ```

#### Long-term Solutions

3. **Update Resource Limits**
   ```bash
   # Increase memory limit
   kubectl patch deployment parts-finder-api -n parts-finder-production -p '{
     "spec": {
       "template": {
         "spec": {
           "containers": [{
             "name": "api",
             "resources": {
               "limits": {
                 "memory": "1Gi",
                 "cpu": "500m"
               }
             }
           }]
         }
       }
     }
   }'
   ```

## Communication Templates

### Incident Declaration

```
🚨 INCIDENT DECLARED - P1

Service: Parts Finder Platform
Environment: Production
Incident: Deployment health check failure
Impact: Service unavailable
Status: Investigating
Timeline: Started at $(date)
On-call: @devops-engineer
Next update: 15 minutes

Details: [Brief description of the issue]
Actions: [Immediate actions being taken]
```

### Status Updates

```
📊 STATUS UPDATE - P1

Time: $(date +%H:%M)
Status: Investigating → Identified → Mitigating → Monitoring → Resolved
Progress: 
- ✅ Identified root cause: [cause]
- 🔄 Implementing fix: [action]
- ⏳ Expected resolution: [time]

Next update: [time]
```

### Resolution Announcement

```
✅ INCIDENT RESOLVED

Incident: [description]
Duration: [start time] - [end time] ([duration])
Root Cause: [explanation]
Resolution: [steps taken]
Prevention: [measures to prevent recurrence]

Service Status: ✅ Operational
Monitoring: Continuing for 2 hours
Post-mortem: Scheduled for [time]
```

## Recovery Procedures

### Full Service Recovery Checklist

- [ ] All pods in Running state
- [ ] Service endpoints updated
- [ ] Health checks passing
- [ ] Error rate < 1%
- [ ] Response time < 250ms
- [ ] Database connections stable
- [ ] Cache functioning normally
- [ ] Monitoring alerts cleared
- [ ] Customer impact verified as resolved

### Post-Incident Activities

1. **Documentation**
   - Complete incident report
   - Document timeline and actions
   - Capture lessons learned

2. **Analysis**
   - Root cause analysis
   - Impact assessment
   - Response time analysis

3. **Prevention**
   - Update monitoring
   - Improve procedures
   - Add automated responses

4. **Communication**
   - Team debrief
   - Stakeholder notification
   - Customer communication (if needed)

### Prevention Measures

1. **Enhanced Monitoring**
   - Add more granular alerts
   - Improve dashboard visibility
   - Set up predictive alerts

2. **Procedure Improvements**
   - Update runbooks
   - Enhance testing procedures
   - Improve rollback automation

3. **Infrastructure Changes**
   - Increase resource capacity
   - Add redundancy
   - Implement circuit breakers

---

## Contact Information

**On-Call Rotation:**
- Primary: @devops-primary
- Secondary: @devops-secondary
- Escalation: @devops-lead

**Team Channels:**
- Slack: #devops-team
- Slack: #deployment-incidents
- Email: devops@company.com

**External Contacts:**
- Cloud Provider Support: [support portal]
- Database Provider: [support portal]
- Monitoring Platform: [support portal]

---

*Last updated: $(date)*  
*Version: 1.0*