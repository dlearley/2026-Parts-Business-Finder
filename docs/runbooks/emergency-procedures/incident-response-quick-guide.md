---
owner: sre
last_updated: 2026-01-27
severity: sev-1
---

# Incident response quick guide

## Goals
- Restore customer impact quickly and safely.
- Communicate clearly.
- Capture learnings.

## First 5 minutes
1. Declare incident and assign roles (IC, Ops, Comms).
2. Establish incident channel/bridge.
3. Confirm scope: which user journeys, which regions, which tenants.
4. Freeze risky changes (pause deploys) if symptoms are unclear.

## Triage
1. Check dashboards: error rate, latency, saturation.
2. Check logs for new errors and correlate with recent changes.
3. Identify likely failing dependency (DB/cache/search/third-party).

## Mitigation options
- Roll back latest deploy (if correlated).
- Disable high-risk feature flags.
- Shed load (rate limit / disable expensive endpoints).
- Scale up critical services.

## Communication
- Update status page every 15–30 minutes.
- Notify support and stakeholders with current impact and ETA.

## Wrap-up
- Ensure monitoring is green.
- Create post-incident review doc and assign action items.
