# Incident Response Standard Operating Procedure (SOP)

## Purpose

Define standard procedures for responding to production incidents to minimize impact and restore service quickly.

## Scope

Applies to all production incidents affecting system availability, performance, or data integrity.

## Roles & Responsibilities

| Role | Responsibilities |
|------|------------------|
| **On-Call Engineer** | First responder, initial triage, incident resolution |
| **Incident Commander** | Coordination, decision-making, communication |
| **Technical Lead** | Technical diagnosis and resolution |
| **Communications Lead** | Status updates, customer communication |
| **Scribe** | Document timeline, actions, decisions |

## Incident Severity Classification

| P0 | Complete outage, data loss, security breach | <5 min response |
| P1 | Major functionality broken, significant impact | <15 min response |
| P2 | Partial functionality impaired, workaround exists | <1 hour response |
| P3 | Minor issues, minimal impact | <4 hours response |

## Standard Response Procedure

### 1. Detection & Acknowledgment
- Receive alert or incident report
- Acknowledge within response time SLA
- Begin documentation

### 2. Initial Assessment
- Determine severity
- Assess customer impact
- Identify affected systems

### 3. Declaration & Communication
- Declare incident in #incidents channel
- Update status page (if customer-facing)
- Activate war room (P0/P1)
- Assign roles

### 4. Diagnosis
- Identify root cause
- Determine mitigation approach
- Check recent changes

### 5. Mitigation
- Implement fix (rollback, scale, hotfix)
- Verify effectiveness
- Monitor for side effects

### 6. Resolution
- Confirm service restored
- Verify metrics normal
- Close incident
- Schedule post-incident review

### 7. Post-Incident
- Document timeline
- Create incident report
- Conduct post-incident review
- Implement preventive measures

## Communication Requirements

### Internal Communication
- **Slack #incidents**: Primary channel
- **War Room**: P0/P1 video conference
- **Update Frequency**: P0 every 15 min, P1 every 30 min

### External Communication
- **Status Page**: Update for customer-facing incidents
- **Customer Support**: Notify of incidents and provide talking points
- **Leadership**: Escalate P0/P1 incidents

## Escalation Procedures

### When to Escalate
- P0 incident (always)
- P1 lasting >30 minutes
- Uncertain next steps
- Potential data loss
- Security incident

### Escalation Path
On-Call → Engineering Lead → CTO → CEO

## Tools & Resources

- **Monitoring**: [Dashboard URL]
- **Logs**: [Log System URL]
- **Status Page**: https://status.example.com
- **Runbooks**: `/docs/runbooks/`
- **War Room**: [Zoom link]

## Related Documents
- [Incident Response Runbook](../runbooks/incident-response.md)
- [On-Call SOP](./on-call.md)
- [Deployment SOP](./deployment.md)

## Review & Approval

| Version | Date | Author | Approver |
|---------|------|--------|----------|
| 1.0 | YYYY-MM-DD | [Name] | [Name] |
