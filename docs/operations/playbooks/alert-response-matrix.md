---
title: Alert Response Matrix
status: active
version: 1.0.0
last_updated: 2024-05-20
---

# Alert Response Matrix

| Alert Name | Severity | Threshold | Immediate Action | Escalation Trigger |
|------------|----------|-----------|------------------|---------------------|
| `ServiceDown` | P1 (Critical) | All replicas failing | Check deployment logs, check Cloud provider status | Immediately to On-call Lead |
| `High5xxErrors` | P2 (High) | > 5% for 2 mins | Check Sentry/Logs for new exceptions | > 10% for 5 mins |
| `DatabaseHighCPU` | P2 (High) | > 85% for 5 mins | Identify slow queries, check connection pool | > 95% or service impact |
| `PodOOMKilled` | P2 (High) | 1+ event in 5 mins | Check memory charts, restart service | Repeated OOMs |
| `LatencyP95High` | P3 (Medium) | > 1s for 5 mins | Check downstream dependencies, DB locks | > 2s |
| `DiskSpaceLow` | P3 (Medium) | > 80% used | Clean logs, rotate old files | > 90% |
| `SSLCertExpiry` | P4 (Low) | < 14 days | Verify auto-renewal or trigger manual renewal | < 7 days |

## Resolution Documentation Template
When resolving an alert, record the following:
1. **Alert Time**:
2. **Detection**: (How was it found?)
3. **Root Cause**:
4. **Resolution**:
5. **Follow-up items**:
