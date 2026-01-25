# Deployment Checklist

## Overview
This checklist must be completed before and after every deployment to ensure reliability and minimize risk.

**Deployment Type:** [Blue-Green/Canary/Rolling]
**Environment:** [Staging/Production]
**Version:** [X.X.X]
**Deployment ID:** [DEPLOYMENT-ID]
**Date:** [DATE]
**Deployed By:** [NAME]

---

## Pre-Deployment Checklist

### Code & Build Verification
- [ ] All code changes reviewed and approved in PRs
- [ ] All unit tests passing (green CI build)
- [ ] All integration tests passing
- [ ] All end-to-end tests passing
- [ ] No security vulnerabilities in dependency scan
- [ ] No security vulnerabilities in container image scan
- [ ] Docker image built successfully
- [ ] Image tagged with correct version number (semantic versioning)
- [ ] Image pushed to container registry
- [ ] Image manifest verified
- [ ] Changelog/update notes documented

### Database Changes
- [ ] Database migrations reviewed
- [ ] Migration scripts tested in staging
- [ ] Rollback scripts prepared and tested
- [ ] Migration executed in staging successfully
- [ ] Data integrity verified after migration
- [ ] Performance impact of migration assessed
- [ ] Migration planned for low-traffic window (if needed)
- [ ] Database backup taken before migration
- [ ] Sufficient database space available
- [ ] Migration documentation complete

### Configuration & Secrets
- [ ] Environment-specific configuration updated
- [ ] All required environment variables defined
- [ ] Secrets stored securely (not in code/Git)
- [ ] Secrets rotated if needed
- [ ] Configuration changes reviewed
- [ ] Configuration validated against schema
- [ ] Feature flags configured correctly
- [ ] Rate limiting rules updated (if needed)
- [ ] API limits configured correctly
- [ ] Third-party API keys validated

### Infrastructure Readiness
- [ ] Sufficient cluster capacity available
- [ ] Node pools ready and healthy
- [ ] Storage provisioned (if needed)
- [ ] Network policies configured
- [ ] Ingress rules updated
- [ ] DNS records configured (if needed)
- [ ] SSL/TLS certificates valid and not expiring
- [ ] Load balancer configuration verified
- [ ] Autoscaling rules configured
- [ ] Resource limits defined

### Monitoring & Observability
- [ ] Monitoring dashboards updated for new version
- [ ] Alert rules configured for new features
- [ ] Logging configuration verified
- [ ] Metrics endpoints available
- [ ] Distributed tracing enabled (if applicable)
- [ ] APM agent configured
- [ ] Log retention policy confirmed
- [ ] Alert notification channels verified
- [ ] Custom dashboards created (if needed)
- [ ] Integration with incident management configured

### Testing Validation
- [ ] Smoke tests executed in staging and passed
- [ ] Integration tests executed and passed
- [ ] Performance tests executed and passed
- [ ] Security tests executed and passed
- [ ] User acceptance testing (UAT) completed (if applicable)
- [ ] API contract tests passed (if applicable)
- [ ] Chaos engineering tests passed (if applicable)
- [ ] Load testing completed for significant changes
- [ ] Accessibility tests passed (if applicable)
- [ ] Cross-browser testing completed (if applicable)

### Documentation
- [ ] Deployment runbook updated
- [ ] API documentation updated
- [ ] Feature documentation completed
- [ ] Known issues documented
- [ ] Breaking changes documented
- [ ] Rollback procedures documented
- [ ] On-call documentation updated
- [ ] Runbook changes reviewed
- [ ] Release notes prepared
- [ ] Knowledge base articles updated (if applicable)

### Security & Compliance
- [ ] Security review completed
- [ ] Penetration test results reviewed (if applicable)
- [ ] Compliance requirements validated
- [ ] Data privacy impact assessment completed
- [ ] Access controls reviewed
- [ ] Audit logging enabled
- [ ] PII handling validated
- [ ] GDPR/CCPA compliance verified (if applicable)
- [ ] Security headers configured
- [ ] CORS policies configured correctly

### Communication & Approval
- [ ] Change request submitted and approved
- [ ] Stakeholders notified of deployment window
- [ ] Release notes shared with stakeholders
- [ ] Support team briefed on changes
- [ ] Customer communication prepared (if user-facing)
- [ ] Social media posts prepared (if applicable)
- [ ] Maintenance window scheduled
- [ ] Internal announcement sent
- [ ] Customer notification sent (if needed)
- [ ] Executive approval obtained (for major releases)

### Backup & Recovery
- [ ] Database backup verified
- [ ] Backup restoration tested
- [ ] Disaster recovery runbook updated
- [ ] RTO/RPO targets confirmed
- [ ] Failover procedures tested (if applicable)
- [ ] Backup retention policy confirmed
- [ ] Emergency rollback plan prepared
- [ ] Critical data identified and backed up
- [ ] Recovery point objective validated
- [ ] Recovery time objective validated

---

## Deployment Execution Checklist

### Pre-Deployment Steps
- [ ] Current deployment state documented
- [ ] Current metrics baselines recorded
- [ ] Current active connections counted
- [ ] Current resource utilization recorded
- [ ] Database connections documented
- [ ] Cache state documented
- [ ] Queue depths documented (if applicable)
- [ ] Rollback plan confirmed
- [ ] Team members assembled
- [ ] Communication channels open

### Deployment Steps
- [ ] Deployment script executed
- [ ] Deployment initiated at correct time
- [ ] Deployment progress monitored
- [ ] No unexpected errors observed
- [ ] Pod rollout monitored
- [ ] Health checks verified
- [ ] Service connectivity verified
- [ ] Database migrations executed successfully
- [ ] Configuration changes applied
- [ ] All pods in ready state

### Post-Deployment Immediate Checks (within 5 minutes)
- [ ] All pods running and healthy
- [ ] All health checks passing
- [ ] Service endpoints responding
- [ ] No errors in application logs
- [ ] Database queries executing successfully
- [ ] Cache connections healthy
- [ ] No spike in error rates
- [ ] Response times within SLA
- [ ] CPU/memory utilization normal
- [ ] No alert firing

### Smoke Tests (within 10 minutes)
- [ ] Health endpoint responds
- [ ] Readiness endpoint responds
- [ ] Metrics endpoint responds
- [ ] API endpoints responding correctly
- [ ] Authentication working
- [ ] Database connectivity verified
- [ ] Cache connectivity verified
- [ ] Third-party integrations working
- [ ] Webhooks firing correctly (if applicable)
- [ ] Scheduled tasks running (if applicable)

---

## Post-Deployment Verification Checklist

### Functional Verification
- [ ] Core functionality tested
- [ ] API endpoints validated
- [ ] User workflows tested
- [ ] Database queries tested
- [ ] Cache functionality tested
- [ ] External integrations tested
- [ ] Authentication/authorization tested
- [ ] File uploads/downloads tested (if applicable)
- [ ] Email notifications tested (if applicable)
- [ ] Background jobs tested (if applicable)

### Performance Verification
- [ ] Response times within SLA (P50 < 150ms)
- [ ] Response times within SLA (P95 < 300ms)
- [ ] Response times within SLA (P99 < 500ms)
- [ ] Error rate < 1%
- [ ] Throughput at expected levels
- [ ] CPU utilization < 70%
- [ ] Memory utilization < 80%
- [ ] Database connection pool healthy
- [ ] Cache hit rate > 80%
- [ ] No performance regression

### Monitoring & Alerting Verification
- [ ] Metrics being collected
- [ ] Dashboards updating correctly
- [ ] Alert rules functioning
- [ ] No false alerts firing
- [ ] Logs being ingested
- [ ] Log queries working
- [ ] APM traces captured
- [ ] Distributed tracing working
- [ ] Error tracking working
- [ ] Uptime monitoring working

### Security Verification
- [ ] Security headers present
- [ ] HTTPS working correctly
- [ ] Authentication working
- [ ] Authorization working
- [ ] No exposed secrets in logs
- [ ] No unauthenticated endpoints exposed
- [ ] Rate limiting working
- [ ] WAF rules active (if applicable)
- [ ] SQL injection protection working
- [ ] XSS protection working

### User Acceptance
- [ ] QA team sign-off obtained
- [ ] Product owner sign-off obtained
- [ ] Key stakeholders verified
- [ ] Customer feedback collected (if applicable)
- [ ] Support team briefed
- [ ] Known issues communicated
- [ ] Feature flags documented (if applicable)
- [ ] Rollout timeline communicated
- [ ] Training materials updated (if needed)
- [ ] Documentation published

---

## Rollback Conditions

**If ANY of the following occur, initiate immediate rollback:**

### Critical Issues
- [ ] Any service completely down
- [ ] Database connection failures
- [ ] Data corruption detected
- [ ] Security vulnerability exposed
- [ ] PII/data leak detected
- [ ] Major functional broken
- [ ] Payment processing failures
- [ ] Authentication/authorization broken

### Performance Issues
- [ ] P99 response time > 2s for > 5 minutes
- [ ] Error rate > 10% for > 5 minutes
- [ ] CPU utilization > 90% for > 10 minutes
- [ ] Memory utilization > 95%
- [ ] Database connection pool exhausted
- [ ] Cache failures causing errors

### Monitoring Issues
- [ ] Critical alerts firing
- [ ] Unable to monitor system
- [ ] Logs not being collected
- [ ] Metrics not being collected
- [ ] APM not working

### Business Impact
- [ ] Customer complaints > 5 within 30 minutes
- [ ] Revenue impact detected
- [ ] SLA breach imminent
- [ ] Regulatory compliance risk

---

## Rollback Execution Checklist

### Pre-Rollback Verification
- [ ] Issue confirmed and documented
- [ ] Rollback approved by engineering manager
- [ ] Rollback plan confirmed
- [ ] Rollback script prepared
- [ ] Stakeholders notified of rollback
- [ ] Communication channel established

### Rollback Execution
- [ ] Current deployment state documented
- [ ] Rollback script executed
- [ ] Rollback progress monitored
- [ ] All pods rolling back
- [ ] Previous version deployed
- [ ] Health checks passing
- [ ] Smoke tests passing
- [ ] Functional verification passing
- [ ] Performance metrics normal
- [ ] No alerts firing

### Post-Rollback Actions
- [ ] Issue root cause documented
- [ ] Incident ticket created
- [ ] Post-incident review scheduled
- [ ] Stakeholders notified
- [ ] Customers communicated with (if affected)
- [ ] Monitoring increased temporarily
- [ ] Hotfix timeline determined
- [ ] Knowledge base updated
- [ ] Team debriefed
- [ ] Lessons learned documented

---

## Deployment Sign-Off

**Deployment Completed By:** [Name]
**Date & Time:** [Date & Time]

**Pre-Deployment Checklist:** [ ] Complete
**Deployment Execution Checklist:** [ ] Complete
**Post-Deployment Checklist:** [ ] Complete
**Overall Status:** [SUCCESS/FAILED/ROLLED_BACK]

**QA Sign-Off:**
- Name: [Name]
- Status: [ ] Approved [ ] Rejected
- Comments: [Comments]

**Product Owner Sign-Off:**
- Name: [Name]
- Status: [ ] Approved [ ] Rejected
- Comments: [Comments]

**Engineering Manager Sign-Off:**
- Name: [Name]
- Status: [ ] Approved [ ] Rejected
- Comments: [Comments]

**DevOps/Platform Sign-Off:**
- Name: [Name]
- Status: [ ] Approved [ ] Rejected
- Comments: [Comments]

---

## Notes & Observations

**Pre-Deployment Notes:**
[Notes]

**Deployment Notes:**
[Notes]

**Post-Deployment Notes:**
[Notes]

**Issues Encountered:**
[Issues]

**Workarounds Applied:**
[Workarounds]

**Action Items:**
1. [Action item]
2. [Action item]
3. [Action item]

---

## Checklist Completion Summary

**Pre-Deployment:** [ ] / [ ] items complete ([X]%)
**Deployment Execution:** [ ] / [ ] items complete ([X]%)
**Post-Deployment:** [ ] / [ ] items complete ([X]%)
**Total:** [ ] / [ ] items complete ([X]%)

**Deployment Result:** [SUCCESS/FAILED/ROLLED_BACK]

---

## Appendix

### Quick Reference Links
- Deployment Runbook: [Link]
- Disaster Recovery Runbook: [Link]
- Monitoring Dashboard: [Link]
- Alerting Console: [Link]
- Logs: [Link]
- API Documentation: [Link]

### Emergency Contacts
- On-Call Engineer: [Phone/Slack]
- Engineering Manager: [Phone/Slack]
- DevOps Lead: [Phone/Slack]
- Product Owner: [Phone/Slack]

### Related Documents
- Performance Test Report: [Link]
- Security Review: [Link]
- Change Request: [Link]
- Release Notes: [Link]

---

**Document Version:** 1.0
**Last Updated:** 2025-01-25
**Next Review:** 2025-04-25
