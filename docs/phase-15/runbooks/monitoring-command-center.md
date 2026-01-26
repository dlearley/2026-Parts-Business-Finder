# Monitoring Command Center — Runbook

## Purpose
Provide a consistent 24/7 operating model for post-launch monitoring, alert response, incident tracking, and stakeholder communication.

## Roles
- **Primary monitor (business hours):** watches dashboards/alerts, performs first triage.
- **On-call engineer (after hours):** acknowledges alerts and executes investigation/mitigation.
- **Incident commander (IC):** owns coordination during Sev1–2 incidents.
- **Comms lead:** updates status page and customer/leadership comms.

## Daily cadence
- **09:00**: Daily standup (15 min)
  - Review previous 24h stability report
  - Review open incidents/known issues
  - Confirm on-call and escalation coverage
- **During business hours**: live dashboard monitoring
- **End of day**: publish daily stability report (template in `../templates/daily-stability-report.md`)

## Core dashboards (minimum set)
- API gateway: RPS, p95 latency, 4xx/5xx, throttling
- Application services: CPU, memory, saturation, p95 latency
- Database: connection usage, slow queries, lock waits, replication lag
- Cache: hit ratio, evictions, memory
- Queues: depth, processing time, DLQ rate
- Integrations: p95 latency, timeout rate, error rate
- CDN: hit ratio, origin latency, edge latency

## Alert handling (5-minute acknowledgement SLA)
1. **Acknowledge** within 5 minutes.
2. **Classify severity** (Sev1–4) per `incident-response.md`.
3. **Triage**
   - Identify affected component
   - Check recent deploys/config changes
   - Check correlated signals (CPU + latency + error rate)
4. **Mitigate**
   - Roll back / disable feature flag / scale out / switch to degraded mode
5. **Communicate**
   - Sev1–2: update stakeholders every 15 minutes
   - Customer-facing: update status page as appropriate
6. **Log everything**
   - Use incident log template: `../logs/incident-log.template.csv`

## Decision authority
- Sev1–2: IC has authority to trigger rollback and traffic shaping (with eng escalation if needed).
- Security impact suspected: immediate security escalation.

## Escalation triggers
- Any Sev1 alert
- p95 latency breach sustained >10 minutes
- Error rate breach sustained >5 minutes
- DB replication lag or connection pool saturation
- Any signs of data loss or security breach

## Notes
- Keep incident/channel communication factual and time-stamped.
- Avoid storing secrets or sensitive customer data in Git-based logs.
