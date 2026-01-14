# Maintenance & Patching

## Dependency Updates

### Schedule

- **Weekly:** Check for updates
- **Immediate:** Security patches
- **Monthly:** Patch/minor updates
- **Quarterly:** Major version upgrades

### Process

1. Update dependencies
2. Run CI (lint/test/build/security)
3. Deploy to staging
4. Run full test suite
5. Deploy to production (blue-green)
6. Monitor for regressions

## Node.js Updates

- Review quarterly
- Test on staging first
- Schedule during maintenance window
- Confirm compatibility with Next.js and Prisma

## Database Maintenance

### Monthly

- Index review and optimization
- Vacuum/cleanup (as appropriate)
- Query performance review
- Connection pool analysis
- Replication lag monitoring (if replicas)

### Backup Verification

```bash
./scripts/backup/backup-database.sh production
./scripts/backup/verify-backup.sh backups/production-backup-<timestamp>.dump
```

### Restore Drill

```bash
./scripts/backup/test-recovery.sh
```

## Infrastructure Maintenance

- Terraform apply for infrastructure changes
- Review IAM permissions for least privilege
- Rotate secrets quarterly or on incident
- Review security group rules quarterly

## Security Patch Policy

- Critical vulnerabilities: patch within 24 hours
- High: patch within 7 days
- Medium: patch within 30 days

## Documentation

All maintenance actions must be documented:
- Date/time
- Change summary
- Impact
- Rollback plan
- Results
