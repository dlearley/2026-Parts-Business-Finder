# Daily Stability Report (Template)

**Date:** YYYY-MM-DD  
**Prepared by:** <name>  
**On-call:** <name/rotation>  
**Reporting window:** 00:00–23:59 <timezone>

## 1) Executive summary
- Overall status: ✅ Green / ⚠️ Yellow / 🔴 Red
- Key wins:
- Key risks / watch items:

## 2) Availability
- **Overall uptime (24h):** ____%  
- **Incidents causing downtime:** <count>

| Service/Component | Target | Actual | Notes |
|---|---:|---:|---|
| API | 99.9% | | |
| Web/App | 99.9% | | |
| Database | 99.9% | | |

## 3) Performance (latency)

| Service/Endpoint group | p50 | p95 | p99 | Target (p95) | Notes |
|---|---:|---:|---:|---:|---|
| API (overall) | | | | <200ms | |
| /auth/* | | | | | |
| /search/* | | | | | |

## 4) Throughput
- Peak RPS: ____
- Average RPS: ____
- Peak transactions/min: ____

## 5) Errors

| Component | 4xx rate | 5xx rate | App errors | Notes |
|---|---:|---:|---:|---|
| API | | | | |
| Background workers | n/a | n/a | | |
| Integrations | | | | |

## 6) Resource utilization

| Service | CPU (avg/peak) | Memory (avg/peak) | Disk I/O notes | Hotspots |
|---|---|---|---|---|
| API | | | | |
| Workers | | | | |
| DB | | | | |
| Cache | | | | |

## 7) Alert activity
- Alerts fired: ____
- Acknowledged within 5 min SLA: ____ / ____
- False positives suspected: ____

| Alert | Severity | Count | Actions taken |
|---|---|---:|---|
|  |  |  |  |

## 8) Customer-reported issues (support)

| Ticket/Case | Priority | Component | Summary | Workaround | Status |
|---|---|---|---|---|---|
|  | P1/P2/P3/P4 |  |  |  |  |

## 9) Incidents (last 24h)

| ID | Sev (1–4) | Start | End | Customer impact | Root cause | Mitigation | Next steps |
|---|---:|---|---|---|---|---|---|
|  |  |  |  |  |  |  |  |

## 10) Action items (next 24h)
- [ ]
- [ ]

## 11) Stakeholder comms
- Status page updated? Yes/No
- Customer comms required? Yes/No
- Leadership summary sent? Yes/No
