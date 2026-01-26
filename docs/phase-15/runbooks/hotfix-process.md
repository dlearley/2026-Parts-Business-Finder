# Hotfix Management — Runbook

## Criteria
- **Immediate hotfix:** data loss risk, security breach, complete outage.
- **Urgent (24h):** major feature broken, significant customer impact.
- **Regular (1 week):** minor issues, limited customer scope.
- **Batch (sprint):** low impact / enhancements.

## Process
1. **Triage & decision**
   - Confirm customer impact and risk
   - Choose mitigation first (rollback/flag) if safer
2. **Implement**
   - Minimal, surgical change
   - Include rollback plan
3. **Validate**
   - Test in staging (or closest environment)
   - Smoke test critical flows
4. **Deploy**
   - Prefer canary/partial rollout if available
   - Monitor error rate and p95 latency for at least 30–60 minutes
5. **Document**
   - Update incident record
   - Add entry to weekly summary
   - Note permanent fix plan if hotfix is a workaround

## Post-deploy monitoring checklist
- [ ] Error rate returned to baseline
- [ ] p95 latency returned to baseline
- [ ] No new alerts introduced
- [ ] Customer impact resolved and communicated
