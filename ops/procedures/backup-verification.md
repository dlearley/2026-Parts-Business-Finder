# Backup Verification Procedure

## Goal
Confirm backups complete successfully and are restorable.

## Daily (recommended)
- [ ] Confirm scheduled backups completed (timestamp + duration)
- [ ] Validate backup size is within expected range
- [ ] Check backup logs for errors/warnings
- [ ] Confirm retention policy enforcement

## Weekly (recommended)
- [ ] Perform a restore test into a non-production environment
- [ ] Validate data integrity checks (row counts / checksums if available)
- [ ] Record RTO/RPO observations

## Escalate if
- Backup failures or partial backups
- Restore test fails
- Significant increase in backup duration or size (potential runaway data/logs)
