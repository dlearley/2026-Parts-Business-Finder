# Runbook Testing & Team Training

## Runbook testing (recommended weekly)
- Tabletop exercise for a Sev1 scenario
- Verify:
  - Alert routing and paging
  - Escalation path
  - Status page procedure
  - Rollback/hotfix decision flow
  - Access to dashboards/logs

## Suggested scenarios
- API 5xx spike due to DB connection saturation
- Latency regression after deployment
- Third-party partner outage
- Cache eviction storm causing DB overload

## Training checklist
- [ ] New on-call engineers complete walkthrough of incident-response.md
- [ ] Practice declaring an incident and assigning roles
- [ ] Practice creating an incident record + updating stakeholders
- [ ] Practice safe rollback / feature-flag disable procedure

## Evidence
Record completion in the weekly stability summary.
