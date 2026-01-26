# Alert Threshold Register

This is the authoritative list of Phase 15 alerts and their thresholds.

> Week 1: leave initial thresholds unchanged.  
> Week 2: tune thresholds based on `baseline-metrics-document.md` and record rationale in `alert-tuning-decisions.md`.

## Thresholds

| Alert | Component | Severity | Metric | Initial threshold | Tuned threshold | `for:` | Notes |
|---|---|---|---|---|---|---|---|
| APIHighErrorRate | API | Critical | 5xx rate | >0.5% | | 5m | Page on sustained customer impact |
| APIHighLatencyP95 | API | Critical | p95 latency | >300ms | | 10m | Tune to meet <200ms target with buffer |
| APILowAvailability | API | Critical | availability | <99.9% | | 5m | Consider burn-rate alerts for SLO |
| ServiceCPUHigh | App | Warning | CPU | >80% | | 15m | Pair with latency/error to page |
| ServiceMemoryHigh | App | Warning | Memory | >85% | | 15m | |
| DiskSpaceLow | Infra | Warning | disk free | <15% | | 30m | |
| DBConnectionSaturation | DB | Critical | pool util | >90% | | 5m | |
| DBReplicationLagHigh | DB | Critical | lag sec | >30s | | 5m | |
| CacheHitRateLow | Cache | Warning | hit rate | <80% | | 30m | Validate against baseline |
| QueueDepthHigh | Queue | Warning | depth | >baseline*2 | | 10m | |
| ThirdPartyLatencyHigh | Integrations | Warning | p95 latency | >baseline*1.5 | | 10m | |

## Ownership
- Ops owns routing, paging policy, and dedup/grouping.
- Eng owns metric correctness and alerts that depend on app instrumentation.
