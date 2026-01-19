# Frequently Asked Questions (FAQ)

## General

### What is the system architecture?
The system uses a microservices/modular architecture deployed on Kubernetes with PostgreSQL database, Redis cache, and various external service integrations. See [Architecture Documentation](../architecture/README.md) for details.

### What are our SLOs?
- **Availability**: 99.9% uptime
- **Response Time P95**: < 200ms
- **Response Time P99**: < 500ms
- **Error Rate**: < 0.1%

### Where can I find system documentation?
- **Architecture**: `/docs/architecture/`
- **Runbooks**: `/docs/runbooks/`
- **APIs**: API documentation portal
- **Training**: `/docs/training/`

## Deployments

### How often do we deploy?
Production deployments occur on [schedule, e.g., Tuesdays and Thursdays]. Emergency hotfixes can be deployed anytime with appropriate approval.

### What is the deployment process?
See the [Deployment Runbook](../runbooks/deployment.md) for complete procedures. High-level: Code review → Tests pass → Staging deployment → Production deployment → Monitoring.

### How do I rollback a deployment?
Follow the [Rollback Runbook](../runbooks/rollback.md). Quick command: `kubectl rollout undo deployment/app-deployment -n production`

### Can I deploy outside the deployment window?
Only for critical hotfixes with Engineering Lead or CTO approval. Follow emergency change procedures.

### How long should I monitor after deployment?
Monitor continuously for at least 30-60 minutes post-deployment. Check metrics every 15 minutes for first hour.

## Incidents & On-Call

### What is considered a P0 incident?
Complete service outage, data loss, security breach, or any issue causing total system unavailability.

### How quickly must I respond to alerts?
- P0: < 5 minutes
- P1: < 15 minutes
- P2: < 1 hour
- P3: < 4 hours

### When should I escalate an incident?
Escalate immediately for:
- P0 incidents (always)
- P1 lasting > 30 minutes
- Security incidents
- Potential data loss
- When uncertain about next steps

### Who is the escalation path?
On-Call Engineer → Engineering Lead → CTO → CEO

### What if I make a mistake during incident response?
Be transparent, document what happened, focus on resolution first, and learn from it in post-incident review. Incidents are learning opportunities, not blame sessions.

## Database

### How do I access the production database?
Production database access is restricted. Use read-only replica for queries. Write access requires approval and audit logging.

### How often are database backups taken?
Automated backups run daily at 2 AM UTC with continuous WAL archiving. Retention: 30 days.

### How do I execute a database migration?
Test in staging first, then in production during deployment window. See [Database Administration Runbook](../runbooks/database-admin.md).

### What if a database migration fails?
Stop immediately, assess impact, and consider rollback. Consult DBA before proceeding. Never continue with failed migration.

### How long are database backups retained?
Standard: 30 days. Critical backups: 90 days. Compliance requirements may extend retention.

## Monitoring & Alerts

### Where are the monitoring dashboards?
[Monitoring System URL] - Dashboards organized by:
- System Overview
- Application Performance
- Infrastructure
- Database

### What alerts will wake me up at night?
Only P0 and P1 alerts are configured for immediate on-call notification:
- Service down
- Error rate > 1%
- Database down
- Critical security events

### How do I silence a noisy alert?
If alert is false positive or needs tuning:
1. Silence temporarily in alerting system
2. Create ticket to adjust threshold
3. Document reasoning
4. Never permanently silence alerts without team agreement

### Can I add custom alerts?
Yes! Work with DevOps/SRE team to add custom alerts. Ensure alert is actionable and has clear runbook.

### Where are application logs?
Logs are aggregated in [Log System URL]. Use query language to search across all services.

## Infrastructure

### What cloud provider do we use?
[AWS / GCP / Azure] - see [Infrastructure Documentation](../architecture/README.md#infrastructure-layer)

### How do I scale the application?
Auto-scaling is configured. Manual scaling: `kubectl scale deployment app-deployment --replicas=N -n production`

### What if we run out of capacity?
Auto-scaling should handle most scenarios. If limits reached, escalate for immediate capacity increase and plan for long-term scaling.

### How do I check infrastructure costs?
Cost dashboard: [Cost Dashboard URL]. Weekly cost reports sent to team. Major increases trigger alerts.

### Can I make infrastructure changes?
Infrastructure changes require:
1. IaC (Terraform) updates
2. Code review
3. Apply in staging first
4. Production change window
5. Follow Change Management SOP

## Security

### How are secrets managed?
Secrets stored in [Vault / AWS Secrets Manager / etc.]. Never hardcode secrets. Access is logged and audited.

### What if I accidentally commit a secret?
1. Rotate the secret immediately
2. Report to security team
3. Remove from git history
4. Review access logs

### How do I report a security vulnerability?
Email: security@company.com or report via security reporting system. Never discuss publicly before remediation.

### What is our security incident procedure?
See [Security Incident Response Runbook](../runbooks/security-incident.md). Report immediately to security team.

### Are there security compliance requirements?
Yes - [SOC2 / HIPAA / PCI-DSS / etc.]. Security team maintains compliance. Follow security best practices.

## Development

### How do I set up local development environment?
See [Local Development Guide](./local-development.md) for complete setup instructions.

### What is the git workflow?
- Feature branches from `main`
- Pull requests require review
- CI/CD tests must pass
- Squash and merge to main
- Tag releases with semantic versioning

### How do I run tests locally?
```bash
# Unit tests
npm test
# or
pytest

# Integration tests
npm run test:integration

# E2E tests
npm run test:e2e
```

### What code style do we follow?
See [Code Style Guide](./code-style.md). Automated linting enforces style. Run `npm run lint` before committing.

### How do I generate API documentation?
API docs auto-generated from OpenAPI/Swagger specs. Update specs in `/api/specs/`.

## Customer Support

### Where do customer support tickets come from?
Support tickets are managed in [Support System]. Integrated with Slack #customer-support.

### What is the support SLA?
- P0: < 1 hour response
- P1: < 4 hours response
- P2: < 24 hours response
- P3: < 48 hours response

### When should I escalate to engineering?
Escalate when:
- Technical issue beyond support scope
- Suspected bug or system issue
- Data integrity concerns
- Customer impact > 10 users

### How do I check system status for customer?
- Status page: https://status.example.com
- Customer-specific health: [Support Dashboard]
- Recent incidents: Check #incidents channel

### What if customer requests data deletion?
Follow [Data Deletion SOP](../sops/data-deletion.md). Involves legal review and audit trail.

## Performance

### What if the system is slow?
1. Check [Monitoring Dashboard] for performance metrics
2. Identify bottleneck (API, database, cache, external service)
3. Follow [Performance Troubleshooting Runbook](../runbooks/performance-troubleshooting.md)
4. Escalate if P1 severity

### What are common performance bottlenecks?
- Database slow queries
- N+1 query problems
- Cache misses
- Insufficient resources
- External service latency

### How do I optimize database queries?
1. Use EXPLAIN ANALYZE to understand query plan
2. Add indexes for commonly queried fields
3. Optimize WHERE clauses
4. Consider query result caching
5. Consult DBA for complex optimizations

### Can I increase cache TTL?
Cache TTL changes require:
1. Analysis of data freshness requirements
2. Testing in staging
3. Monitoring cache hit rate
4. Gradual rollout

## Feature Flags

### How do I enable a feature flag?
Access [Feature Flag Dashboard], select feature, configure rollout percentage or user targeting.

### Can I disable a feature in production?
Yes! Feature flags allow instant disable without deployment. Document reason and notify team.

### How long should feature flags live?
Remove feature flags once feature is stable (typically 2-4 weeks post-launch). Clean up old flags quarterly.

### What if a feature behind a flag is broken?
Disable the feature flag immediately, investigate root cause, fix, and re-enable gradually.

## Access & Permissions

### How do I get production access?
1. Complete all training
2. Pass certification
3. Request access via [Access Request System]
4. Approval from Engineering Lead
5. Production access is audited

### Why don't I have database write access?
Database write access is restricted to prevent accidental data modification. Use application APIs or request temporary access with justification.

### How do I reset my credentials?
Use [Credential Management System] to rotate credentials. Never share credentials.

### What if I lose my 2FA device?
Contact IT immediately: it@company.com or Slack #it-support. Have backup codes available.

## Miscellaneous

### Where is the team calendar?
[Calendar URL] - includes deployment windows, on-call rotation, and team events.

### How do I join on-call rotation?
Complete all training, pass certification, shadow on-call shifts, then request to join rotation.

### What if I'm on-call and going on vacation?
Swap with team member at least 1 week in advance. Update on-call schedule system.

### How do I contribute to documentation?
Create PR with documentation updates. All documentation is in `/docs` directory.

### Where can I find historical incident reports?
[Incident Management System] - includes post-incident reviews and lessons learned.

### Who do I contact for [specific issue]?
See [Team Contact Directory] or ask in #engineering-help Slack channel.

## Need More Help?

- **Slack**: #engineering-help
- **Email**: eng-team@company.com
- **On-Call**: Page via PagerDuty for urgent production issues
- **Training**: Schedule 1:1 with team lead

## Contributing to FAQ

Have a question that should be added?
- Submit PR to add to this FAQ
- Post in #documentation
- Email: docs@company.com
