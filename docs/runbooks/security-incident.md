# Security Incident Response Runbook

## Overview

This runbook describes procedures for responding to security incidents affecting the Parts Business Finder platform.

## Incident Classification

### Severity Levels

| Level | Description | Examples | Response Time |
|-------|-------------|----------|---------------|
| SEV1 | Active breach, data exfiltration | Unauthorized access to PII, active attack | Immediate |
| SEV2 | Potential breach, vulnerability exploited | Suspicious activity, compromised credentials | 15 minutes |
| SEV3 | Security concern, no active threat | Failed login attempts, policy violation | 1 hour |

## Immediate Response (First 15 Minutes)

### Step 1: Confirm and Classify

```bash
# Check security alerts
kubectl logs -l app=security-scanner -n monitoring --tail=100

# Review authentication logs
./scripts/security/review-auth-logs.sh --since="1 hour ago"

# Check for unusual API activity
./scripts/security/check-api-anomalies.sh
```

**Classification Questions**:
- Is there active unauthorized access?
- Is data being exfiltrated?
- Which systems are affected?
- How many users are impacted?

### Step 2: Activate Incident Response Team

**SEV1**: Page security team immediately
```bash
/pd page security-oncall "SECURITY INCIDENT - Active breach detected"
```

**Notify**:
- Security Lead
- Engineering Manager
- Legal/Compliance (for data breaches)
- Executive team (for SEV1)

### Step 3: Initial Containment

**If credentials compromised**:
```bash
# Revoke compromised tokens
./scripts/security/revoke-tokens.sh --user <user_id>

# Force password reset
./scripts/security/force-password-reset.sh --user <user_id>

# Disable compromised API keys
./scripts/security/disable-api-key.sh --key <key_id>
```

**If system compromised**:
```bash
# Isolate affected pods
kubectl cordon <node_name>
kubectl drain <node_name> --ignore-daemonsets

# Block suspicious IP
./scripts/security/block-ip.sh <ip_address>

# Enable enhanced logging
./scripts/security/enable-audit-mode.sh
```

## Investigation Phase

### Step 4: Preserve Evidence

```bash
# Snapshot affected instances
aws ec2 create-snapshot --volume-id <volume_id> --description "Security incident $(date +%Y%m%d)"

# Export logs
./scripts/security/export-logs.sh --start "2024-01-01T00:00:00Z" --end "now" --output /secure-storage/incident-logs/

# Document system state
kubectl get all -A -o yaml > /secure-storage/incident-logs/k8s-state.yaml
```

### Step 5: Determine Scope

**Questions to Answer**:
1. When did the incident begin?
2. What was the attack vector?
3. Which systems were accessed?
4. What data was potentially exposed?
5. Are attackers still present?

**Investigation Commands**:
```bash
# Timeline analysis
./scripts/security/build-timeline.sh --incident-id <id>

# User activity audit
./scripts/security/audit-user-activity.sh --user <user_id> --days 7

# API access patterns
./scripts/security/analyze-api-access.sh --since "7 days ago"

# Database query audit
./scripts/security/audit-db-queries.sh --since "24 hours ago"
```

### Step 6: Identify Affected Data

```sql
-- Check for unauthorized data access
SELECT user_id, table_name, query_type, timestamp
FROM audit_log
WHERE timestamp > NOW() - INTERVAL '24 hours'
AND user_id NOT IN (SELECT id FROM authorized_users)
ORDER BY timestamp DESC;

-- Identify potentially exposed records
SELECT COUNT(*), table_name
FROM access_log
WHERE ip_address = '<suspicious_ip>'
GROUP BY table_name;
```

## Containment and Eradication

### Step 7: Full Containment

**If malware detected**:
```bash
# Quarantine affected pods
kubectl delete pod <pod_name> -n production

# Rebuild from known good image
kubectl rollout restart deployment/parts-api -n production
```

**If credentials stolen**:
```bash
# Rotate all secrets
./scripts/security/rotate-all-secrets.sh

# Invalidate all sessions
./scripts/security/invalidate-sessions.sh --all

# Update database passwords
./scripts/security/rotate-db-credentials.sh
```

### Step 8: Eradication

1. Patch exploited vulnerability
2. Remove attacker access
3. Clean compromised systems
4. Update firewall rules

```bash
# Update WAF rules
./scripts/security/update-waf-rules.sh --block-pattern "<attack_signature>"

# Deploy security patch
./scripts/deployment/deploy.sh production --security-patch

# Verify eradication
./scripts/security/verify-clean.sh
```

## Recovery Phase

### Step 9: Restore Normal Operations

```bash
# Re-enable services
kubectl uncordon <node_name>

# Restore from clean backup if needed
./scripts/backup/restore-database.sh --backup <backup_id> --verify

# Resume normal monitoring
./scripts/security/disable-audit-mode.sh
```

### Step 10: Monitor for Recurrence

```bash
# Enable enhanced monitoring for 7 days
./scripts/security/enable-enhanced-monitoring.sh --duration "7d"

# Set up specific alerts for attack patterns
./scripts/security/add-detection-rule.sh --pattern "<attack_pattern>"
```

## Communication

### Internal Communication

**Template for Security Team**:
```
SECURITY INCIDENT UPDATE - [TIME]

Status: [Investigating/Contained/Resolved]
Severity: SEV[1/2/3]
Summary: [Brief description]
Affected Systems: [List]
User Impact: [Description]
Current Actions: [What we're doing]
Next Update: [Time]
```

### Customer Communication

**Required if PII exposed**:
1. Work with Legal to draft notification
2. Identify affected users
3. Prepare breach notification letter
4. File regulatory notifications as required

**Template**:
```
Subject: Important Security Notice

Dear [Customer],

We are writing to inform you of a security incident that may have
affected your personal information...

[Details of what happened]
[What data was involved]
[What we are doing]
[What you can do]
[Contact information]
```

## Post-Incident

### Step 11: Post-Incident Review

Schedule within 48 hours:

1. **Timeline**: Document complete timeline of events
2. **Root Cause**: Identify how the incident occurred
3. **Response Analysis**: What worked? What didn't?
4. **Improvements**: Action items to prevent recurrence

### Step 12: Documentation

Required documentation:
- Incident report
- Technical analysis
- Impact assessment
- Remediation steps taken
- Lessons learned
- Action items

## Security Contacts

| Role | Name | Phone | Email |
|------|------|-------|-------|
| Security Lead | [TBD] | [TBD] | security@parts-finder.com |
| CISO | [TBD] | [TBD] | [TBD] |
| Legal | [TBD] | [TBD] | legal@parts-finder.com |
| External Security | [TBD] | [TBD] | [TBD] |

## External Resources

- AWS Security: 1-800-xxx-xxxx
- FBI IC3: ic3.gov
- Local Law Enforcement: [TBD]

## Related Documents

- [Incident Response](incident-response.md)
- [Data Classification Policy](../security/data-classification.md)
- [Security Monitoring](../monitoring/README.md)
