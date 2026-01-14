# Disaster Recovery Plan

## Objectives

- **RTO (Recovery Time Objective):** < 1 hour
- **RPO (Recovery Point Objective):** < 5 minutes

## Backup Strategy

### Database Backups

- **Frequency:** Automated daily + on-demand before major changes
- **Retention:** 30 days (production), 14 days (staging), 7 days (dev)
- **Method:** RDS automated backups + pg_dump snapshots
- **Encryption:** AES-256 at rest
- **Cross-region:** Optional S3 replication for backups
- **Testing:** Monthly restore drills

### Application State

- **Docker images:** Container registry with versioned tags
- **Infrastructure:** Terraform state in S3 with versioning
- **Configuration:** Environment variables in AWS Secrets Manager
- **Static assets:** S3 bucket with versioning

## Disaster Scenarios

### 1. Database Corruption

**Detection:** Consistency check fails, application errors

**Response:**

```bash
# 1. Identify last known good backup
ls -lh backups/production-backup-*.dump

# 2. Verify backup integrity
./scripts/backup/verify-backup.sh backups/production-backup-<timestamp>.dump

# 3. Restore to staging first for validation
./scripts/backup/restore-database.sh backups/production-backup-<timestamp>.dump staging

# 4. If validated, restore to production
./scripts/backup/restore-database.sh backups/production-backup-<timestamp>.dump production
```

**Validation:**
- Run integrity checks
- Test critical user workflows
- Verify data consistency

**Duration:** ~30 minutes

### 2. Complete Infrastructure Failure

**Detection:** All health checks fail, region unavailable

**Response:**

1. **Activate DR site** (if multi-region setup available)
2. **Restore database from backup**
3. **Deploy application from last known good image**
4. **Update DNS to point to DR site**
5. **Verify all services operational**
6. **Notify users via status page**

**Commands:**

```bash
# Deploy to DR region
cd infrastructure
terraform workspace select dr
terraform apply -var-file=environments/dr.tfvars

# Restore database
./scripts/backup/restore-database.sh <latest-backup> production

# Deploy application
./scripts/deploy/deploy-production.sh <last-stable-version>
```

**Duration:** 30-45 minutes

### 3. Data Center / AWS Region Outage

**Detection:** Multiple failures in same region

**Response:**

- Auto-failover to backup region (if configured)
- Restore from cross-region backup
- Update DNS records
- Monitor health of backup region

**Automation:** Use Route 53 health checks for automatic DNS failover

**Duration:** < 5 minutes (automated)

### 4. Cybersecurity Incident

**Detection:** Intrusion detected, data breach suspected

**Immediate Actions:**

1. **Isolate affected systems**
2. **Gather forensic evidence (logs, snapshots)**
3. **Notify security team**
4. **Restore from pre-incident backup**
5. **Patch vulnerability**
6. **Review access logs for scope**
7. **Redeploy to clean infrastructure**

**Commands:**

```bash
# Isolate instance
aws ec2 modify-instance-attribute --instance-id <id> --no-source-dest-check

# Create snapshots for forensics
aws rds create-db-snapshot --db-instance-identifier <id> --db-snapshot-identifier forensic-<timestamp>

# Restore from pre-breach backup
./scripts/backup/restore-database.sh <pre-breach-backup> production
```

**Duration:** 1-4 hours depending on scope

## Testing Procedures

### Monthly DR Test

Run the disaster recovery test script:

```bash
./scripts/backup/test-recovery.sh
```

This validates:
- Backup integrity
- Restore procedure
- Data consistency
- Application functionality post-restore

Document results:
- Actual RTO achieved
- Issues encountered
- Improvements identified

### Quarterly Full DR Drill

1. Simulate complete infrastructure failure
2. Activate DR procedures
3. Restore full stack in backup region
4. Time the entire process
5. Document gaps and update procedures

## Communication

### Internal

- Slack channel: `#incidents`
- Email: `devops@parts-finder.example.com`
- On-call: Via PagerDuty/OpsGenie

### External

- Status page: `status.parts-finder.example.com`
- Customer notifications: Email to affected users
- Social media: Twitter @PartsFinderStatus

## Post-Incident

1. **Incident report:** Document timeline, root cause, actions taken
2. **Post-mortem:** Blameless review of incident
3. **Action items:** Identify improvements
4. **Update procedures:** Incorporate learnings
5. **Training:** Share lessons with team

## Backup Validation

Run weekly verification:

```bash
./scripts/backup/verify-backup.sh <latest-backup>
```

Expected: ✅ Backup is valid, tables counted, no corruption

## Contact Information

- **Primary On-Call:** +1-XXX-XXX-XXXX
- **AWS Support:** Enterprise Support Portal
- **Database Administrator:** dba@parts-finder.example.com
- **Security Team:** security@parts-finder.example.com

## Related Documentation

- [Operations Manual](OPERATIONS.md)
- [Deployment Guide](DEPLOYMENT.md)
- [Incident Response Runbook](runbooks/INCIDENT_RESPONSE.md)
