# Incident Response Runbook

## Goals

- Restore service quickly (MTTR < 30 minutes)
- Minimize customer impact
- Maintain clear communication
- Preserve evidence for root cause analysis

## Severity Levels

- **SEV0:** Complete outage, data breach
- **SEV1:** Partial outage (>25% users), severe degradation
- **SEV2:** Minor disruption
- **SEV3:** Low impact

## Immediate Actions (First 5 Minutes)

1. **Acknowledge alert** (PagerDuty)
2. **Assess impact**
   - Can users search parts?
   - Are core APIs responding?
   - Is checkout/payment affected (if applicable)?
3. **Declare severity**
4. **Create incident channel**: `#incident-YYYYMMDD-<summary>`
5. **Assign roles**
   - Incident Commander
   - Operations Lead
   - Communications Lead

## Investigation Checklist

### Application

- Check health endpoint: `GET /api/health`
- Check error tracking (Sentry)
- Review recent deployments
- Inspect logs in CloudWatch

### Infrastructure

- ALB target health
- ECS service status
- RDS status and connections
- Redis status

## Mitigation Options

### 1. Rollback

If incident correlates with recent deployment:

```bash
./scripts/deploy/auto-rollback.sh
```

### 2. Scale Up

If traffic spike:

```bash
aws ecs update-service --cluster <cluster> --service <service> --desired-count <n>
aws ecs wait services-stable --cluster <cluster> --services <service>
```

### 3. Disable Feature Flags

If feature-related incident:
- Toggle feature flags off (via config store)

### 4. Database Failover

If RDS degradation:
- Evaluate RDS Multi-AZ failover
- Consider restoring from backup if corruption

## Communication

### Internal Updates

- Update incident channel every 15 minutes
- Document actions taken

### External Updates

- Update status page
- Notify affected customers if SEV0/SEV1

Template:

> We are investigating an issue affecting Parts Business Finder. Next update in 15 minutes.

## Resolution

1. Confirm service restored
2. Monitor for 30 minutes
3. Close incident

## Post-Incident

Within 48 hours:

- Create post-mortem
- Identify root cause
- Document action items
- Update runbooks and monitoring

## Tools

- CloudWatch Logs
- CloudWatch Alarms
- GitHub Actions deployment logs
- Sentry (errors)
- DataDog/New Relic (APM)
