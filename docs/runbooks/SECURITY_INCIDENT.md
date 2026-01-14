# Security Incident Runbook

## Goals

- Contain incident quickly
- Preserve evidence
- Restore safe operations
- Meet legal/compliance requirements

## Detection Sources

- CloudWatch alerts
- Sentry anomaly spikes
- WAF/ALB suspicious traffic patterns
- Credential exposure notifications
- Customer reports

## Immediate Containment (First 15 Minutes)

1. **Declare security incident** and create incident channel
2. **Restrict access**
   - Rotate compromised credentials
   - Revoke IAM tokens
3. **Isolate affected systems**
   - Scale down suspicious services
   - Block IPs at WAF/ALB
4. **Preserve evidence**
   - Snapshot RDS
   - Export logs
   - Preserve container image digests

## Evidence Collection

- CloudWatch logs export
- ALB access logs
- VPC Flow Logs (if enabled)
- RDS snapshots
- GitHub audit logs

## Remediation

1. Identify vulnerability vector
2. Patch and validate fix
3. Restore from pre-incident backup if data integrity impacted
4. Rotate secrets
5. Validate least privilege IAM

## Recovery

- Deploy patched version via blue-green
- Run security checks:

```bash
./scripts/deploy/security-checks.sh
```

- Monitor error rates and suspicious traffic

## Notifications

- Internal leadership
- Security/legal/compliance
- Customers (if required)
- Regulators (if required)

## Post-Incident

- Post-mortem with root cause
- Action items
- Update runbooks and monitoring
- Security training if required
