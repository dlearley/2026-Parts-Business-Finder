# Incident Response Runbook

## Overview

This runbook provides procedures for responding to production incidents, coordinating response efforts, and restoring service stability.

## Incident Severity Levels

| Severity | Description | Response Time | Examples |
|----------|-------------|---------------|----------|
| **P0 - Critical** | Complete service outage, data loss, security breach | Immediate (< 5 min) | - Total site down<br>- Data breach<br>- Payment system failure |
| **P1 - High** | Major functionality broken, significant customer impact | < 15 minutes | - Authentication down<br>- Core API failures<br>- Performance degradation >50% |
| **P2 - Medium** | Partial functionality impacted, workaround available | < 1 hour | - Non-critical feature broken<br>- Performance degradation <50%<br>- Isolated user issues |
| **P3 - Low** | Minor issues, minimal customer impact | < 4 hours | - UI glitches<br>- Non-critical bugs<br>- Documentation errors |

## Incident Response Lifecycle

```
Detect → Respond → Mitigate → Resolve → Review
   ↓        ↓         ↓          ↓         ↓
 Alert   Assess   Implement   Verify   Learn
         Triage   Solution    Fixed    Improve
```

## Quick Response Guide

### P0 - Critical Incident

```bash
# 1. Acknowledge alert immediately
# 2. Post in #incidents channel
"🚨 P0 INCIDENT - [Brief description]
Detected at: [timestamp]
Responder: @[your-name]
War room: [Zoom link]
Status: https://status.example.com"

# 3. Update status page
# 4. Activate war room
# 5. Begin diagnosis
# 6. Execute mitigation
# 7. Communicate every 15 minutes
```

### P1 - High Severity

```bash
# 1. Acknowledge alert within 15 min
# 2. Post in #incidents channel
# 3. Update status page if customer-facing
# 4. Begin diagnosis
# 5. Execute mitigation
# 6. Communicate every 30 minutes
```

## Incident Response Procedure

### Step 1: Detection & Acknowledgment

**Actions**:
- Receive alert (monitoring, customer report, internal detection)
- Acknowledge alert in monitoring system
- Note detection time

**Commands**:
```bash
# Acknowledge alert in PagerDuty/monitoring system
# or simply note the time
export INCIDENT_START_TIME=$(date +%Y-%m-%d_%H:%M:%S)
```

**Duration**: < 1 minute

---

### Step 2: Initial Assessment

**Actions**:
- Determine severity level
- Assess customer impact
- Identify affected systems

**Quick Assessment Checklist**:
- [ ] Is the site down? (P0)
- [ ] Can users log in? (P0/P1)
- [ ] Are critical transactions processing? (P0/P1)
- [ ] What percentage of users affected?
- [ ] Is data at risk? (P0)
- [ ] Is there a security concern? (P0)

**Commands**:
```bash
# Check service health
curl -I https://api.example.com/health

# Check error rate
# (View monitoring dashboard)

# Check recent deployments
kubectl rollout history deployment/app-deployment -n production

# Check system logs for errors
kubectl logs -l app=main-app --tail=100 | grep ERROR
```

**Duration**: 2-5 minutes

---

### Step 3: Incident Declaration & Communication

**Actions**:
- Declare incident severity
- Post in #incidents channel
- Update status page
- Activate war room (P0/P1)

**Communication Templates**:

**P0 Incident**:
```
🚨 P0 INCIDENT DECLARED
Issue: [Brief description]
Impact: [Customer/business impact]
Affected: [% of users, specific functionality]
Detected: [Time]
Responder: @[name]
War Room: [Zoom link]
Status Page: https://status.example.com
Updates: Every 15 minutes
```

**P1 Incident**:
```
⚠️ P1 INCIDENT DECLARED
Issue: [Brief description]
Impact: [Customer/business impact]
Affected: [% of users, specific functionality]
Detected: [Time]
Responder: @[name]
Status Page: https://status.example.com (if customer-facing)
Updates: Every 30 minutes
```

**Duration**: 2-3 minutes

---

### Step 4: Assembly & Coordination

**Actions**:
- Identify required responders
- Assign roles
- Establish communication channels

**Incident Response Roles**:

| Role | Responsibilities |
|------|------------------|
| **Incident Commander** | Overall coordination, decisions, communication |
| **Technical Lead** | Technical diagnosis and resolution |
| **Communications Lead** | Status updates, customer communication |
| **Scribe** | Document timeline, actions, decisions |

**Coordination**:
```bash
# For P0/P1, establish war room
# Assign roles in #incidents channel:
"Incident Roles:
IC (Incident Commander): @[name]
Tech Lead: @[name]
Comms Lead: @[name]
Scribe: @[name]
War Room: [Zoom link]"
```

**Duration**: 3-5 minutes (P0/P1)

---

### Step 5: Diagnosis

**Actions**:
- Identify root cause
- Determine appropriate mitigation
- Consider rollback vs. fix-forward

**Diagnostic Commands**:

```bash
# Check application health
curl https://api.example.com/health

# Check recent changes
git log --since="1 hour ago" --oneline
kubectl rollout history deployment/app-deployment -n production

# Check error logs
kubectl logs -l app=main-app --tail=200 | grep -i error

# Check resource utilization
kubectl top pods -n production
kubectl top nodes

# Check database status
# Connect to database and check connections, slow queries

# Check external dependencies
curl https://api.external-service.com/health

# Check for anomalies in monitoring
# Review dashboards for spikes, drops, or unusual patterns
```

**Common Diagnostic Patterns**:

1. **Recent Deployment**: Consider rollback
2. **Resource Exhaustion**: Scale up or restart
3. **Database Issues**: Check connections, slow queries
4. **External Dependency**: Implement circuit breaker or workaround
5. **Traffic Spike**: Scale horizontally, enable rate limiting

**Duration**: 5-30 minutes

---

### Step 6: Mitigation & Resolution

**Actions**:
- Implement fix to restore service
- Verify mitigation effectiveness
- Monitor for side effects

**Mitigation Options** (in order of preference):

1. **Rollback** (fastest for deployment issues)
   ```bash
   kubectl rollout undo deployment/app-deployment -n production
   ```

2. **Scale/Restart** (for resource issues)
   ```bash
   # Scale up
   kubectl scale deployment app-deployment --replicas=10 -n production
   
   # Restart pods
   kubectl rollout restart deployment/app-deployment -n production
   ```

3. **Feature Flag Disable** (for feature-specific issues)
   ```bash
   # Disable problematic feature
   curl -X POST https://api-admin.example.com/feature-flags/[feature-id]/disable \
     -H "Authorization: Bearer $ADMIN_TOKEN"
   ```

4. **Traffic Routing** (route around problem)
   ```bash
   # Route traffic to specific version or region
   kubectl patch service app-service -p '{"spec":{"selector":{"version":"stable"}}}'
   ```

5. **Hotfix Deployment** (when rollback not possible)
   ```bash
   # Deploy emergency hotfix
   # (Follow expedited deployment process)
   ```

6. **Failover to DR** (catastrophic failure)
   ```bash
   # Execute disaster recovery failover
   # (See DR runbook)
   ```

**Verification**:
```bash
# Verify health restored
curl https://api.example.com/health

# Check error rate dropped
# (Monitor dashboard)

# Verify user impact reduced
# (Check support tickets, user reports)
```

**Duration**: 10-60 minutes

---

### Step 7: Monitoring & Validation

**Actions**:
- Monitor metrics for sustained recovery
- Verify customer impact resolved
- Ensure no side effects from mitigation

**Monitoring Checklist**:
- [ ] Error rate < 0.1%
- [ ] Response time within SLO
- [ ] Resource utilization normal
- [ ] No new alerts firing
- [ ] Customer reports decreasing
- [ ] Support tickets stabilizing

**Duration**: 15-30 minutes

---

### Step 8: Communication Updates

**Actions**:
- Provide regular status updates
- Update status page
- Communicate resolution when appropriate

**Update Templates**:

**Investigating Update**:
```
UPDATE [HH:MM UTC]
Status: Investigating
Progress: [What we've found so far]
Impact: [Current customer impact]
Next update: [Time]
```

**Identified Update**:
```
UPDATE [HH:MM UTC]
Status: Identified
Issue: [Root cause identified]
Fix: [Mitigation being implemented]
ETA: [Estimated resolution time]
Next update: [Time]
```

**Resolved Update**:
```
UPDATE [HH:MM UTC]
Status: Resolved
Issue: [What happened]
Resolution: [How it was fixed]
Impact: [Summary of customer impact]
Prevention: [What we're doing to prevent recurrence]
Post-incident review: [Date/time]
```

**Frequency**:
- P0: Every 15 minutes
- P1: Every 30 minutes
- P2: Every 2 hours
- Continue until resolved

---

### Step 9: Incident Resolution

**Actions**:
- Declare incident resolved
- Update all communication channels
- Thank responders
- Schedule post-incident review

**Resolution Criteria**:
- [ ] Service fully restored
- [ ] Metrics back to normal for 15+ minutes
- [ ] Customer impact eliminated
- [ ] Root cause identified
- [ ] Permanent fix planned or implemented
- [ ] All alerts cleared

**Resolution Communication**:
```
✅ INCIDENT RESOLVED
Duration: [X hours Y minutes]
Impact: [Summary]
Resolution: [What was done]
Root cause: [Brief explanation]
Prevention: [Next steps]
Post-incident review: [Scheduled date/time]
Thanks to: @[all responders]
```

---

### Step 10: Post-Incident Activities

**Immediate (within 2 hours)**:
- [ ] Export and preserve logs
- [ ] Document timeline
- [ ] Create incident ticket
- [ ] Schedule post-incident review

**Short-term (within 24 hours)**:
- [ ] Complete incident report
- [ ] Identify action items
- [ ] Begin root cause fix
- [ ] Update monitoring/alerts if needed

**Long-term (within 1 week)**:
- [ ] Conduct post-incident review
- [ ] Implement preventive measures
- [ ] Update runbooks
- [ ] Share learnings with team

---

## Incident Communication Guidelines

### Internal Communication

**Slack #incidents Channel**:
- All incidents start here
- Provide regular updates
- Clear, concise status
- Tag relevant people
- Use threads for discussions

**War Room (Zoom/Video)**:
- For P0/P1 incidents
- Join when requested
- Mute when not speaking
- Scribe documents all discussions
- Screen share for collaboration

### External Communication

**Status Page**:
- Update for customer-facing incidents
- Be transparent but concise
- Regular updates
- Resolve when truly fixed

**Customer Support**:
- Notify support team of incidents
- Provide talking points
- Update when resolved
- Share workarounds if available

**Leadership**:
- Notify for P0/P1 incidents
- Provide ETA if possible
- Escalate if needed
- Summarize after resolution

## Escalation Procedures

### When to Escalate

- P0 incident (always escalate)
- P1 incident lasting > 30 minutes
- Uncertain about next steps
- Need additional expertise
- Potential data loss
- Security incident
- Legal/compliance implications

### Escalation Path

1. **On-Call Engineer** → 2. **Engineering Lead** → 3. **CTO** → 4. **CEO**

**Parallel Escalations**:
- **Security**: Security team immediately for security incidents
- **Legal**: Legal team for data breaches, compliance issues
- **PR/Comms**: Major incidents with press implications

### Emergency Contacts

| Role | Name | Phone | Email |
|------|------|-------|-------|
| On-Call Engineer | [Name] | [Phone] | [Email] |
| Engineering Lead | [Name] | [Phone] | [Email] |
| DevOps Lead | [Name] | [Phone] | [Email] |
| DBA | [Name] | [Phone] | [Email] |
| Security Lead | [Name] | [Phone] | [Email] |
| CTO | [Name] | [Phone] | [Email] |

## Common Incident Scenarios

### Scenario 1: Complete Site Down

**Symptoms**: All requests failing, monitoring shows 0% availability

**Quick Response**:
```bash
# 1. Check infrastructure
kubectl get nodes
kubectl get pods --all-namespaces

# 2. Check load balancer
# 3. Check DNS
dig example.com

# 4. Check recent changes
kubectl rollout history deployment/app-deployment -n production

# 5. Consider rollback or failover
```

### Scenario 2: High Error Rate

**Symptoms**: Errors > 1%, specific endpoints failing

**Quick Response**:
```bash
# 1. Check error logs
kubectl logs -l app=main-app --tail=200 | grep ERROR

# 2. Check recent deployments
# 3. Check database
# 4. Check external dependencies
# 5. Consider rollback
```

### Scenario 3: Performance Degradation

**Symptoms**: Slow response times, timeouts

**Quick Response**:
```bash
# 1. Check resource utilization
kubectl top pods
kubectl top nodes

# 2. Check database slow queries
# 3. Check cache hit rate
# 4. Check for traffic spike
# 5. Consider scaling
```

## Tools & Resources

- **Monitoring**: [Monitoring Dashboard URL]
- **Logs**: [Log Aggregation URL]
- **Status Page**: https://status.example.com
- **Runbooks**: `/docs/runbooks/`
- **War Room**: [Zoom link in #incidents]

## Related Documents

- [Deployment Runbook](./deployment.md)
- [Rollback Runbook](./rollback.md)
- [Incident Response SOP](../sops/incident-response.md)
- [Database Administration Runbook](./database-admin.md)

## Incident Metrics

Track and improve:
- **MTTD** (Mean Time To Detect): < 5 minutes
- **MTTR** (Mean Time To Resolve): < 30 minutes (P0), < 2 hours (P1)
- **Incident Frequency**: Trending down
- **Repeat Incidents**: Minimize through prevention
