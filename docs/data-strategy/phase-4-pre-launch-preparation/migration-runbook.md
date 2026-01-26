# Phase 4: Pre-Launch Preparation

## Migration Runbook

### Pre-Migration Checklist (T-48h)
- [ ] Freeze all non-critical changes to legacy system.
- [ ] Verify staging environment is clean and ready.
- [ ] Run final dry-run of migration scripts in staging.
- [ ] Confirm all data team members have access and are available.
- [ ] Backup production environment (if not empty).

### Migration Steps (Execution Day)
1. **Cutoff:** Set legacy system to read-only mode.
2. **Final Export:** Export all data from legacy DB.
3. **Backup:** Take a snapshot of the legacy export.
4. **Transform:** Run transformation scripts on exported data.
5. **Load:** Import transformed data into production DB.
6. **Validate:** Run post-migration validation suite.
7. **Sign-off:** Data owner verifies results.

### Rollback Procedure
1. If validation fails critically, stop the process.
2. Clear production DB tables.
3. Restore from the most recent stable backup.
4. Set legacy system back to read/write mode.
5. Post-mortem to identify failure cause.

## Data Readiness Checklist
- [ ] Data inventory complete.
- [ ] Transformation rules documented and tested.
- [ ] Master data consolidated.
- [ ] Performance testing passed.
- [ ] Backups verified.
