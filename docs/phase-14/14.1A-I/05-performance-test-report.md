# 14.1A-I – Performance Test Report

## Document control

| Field | Value |
|---|---|
| Version | 0.1 |
| Date | YYYY-MM-DD |
| Environment | Production-equivalent (name/ID) |
| Tooling | (k6/JMeter/Locust/Gatling/etc.) |
| Owner |  |
| Reviewers |  |

## Targets

Define explicit performance targets.

| Metric | Target |
|---|---:|
| Sustained load | 2x expected production |
| P95 API latency | < 200 ms |
| Error rate | < ___% |
| RTO | < 5 minutes (or defined) |
| RPO | 0 / defined |

## Test scenarios

| Scenario | Description | Duration | Peak RPS | Data volume | Notes |
|---|---|---:|---:|---:|---|
| Baseline | expected prod load |  |  |  |  |
| Stress | ramp to 2x |  |  |  |  |
| Spike | short burst |  |  |  |  |
| Soak | long duration |  |  |  |  |

## Results summary

| Scenario | P50 ms | P95 ms | P99 ms | Error % | Throughput | Pass/Fail | Evidence |
|---|---:|---:|---:|---:|---:|---:|---|
| Baseline |  |  |  |  |  |  |  |
| Stress |  |  |  |  |  |  |  |
| Spike |  |  |  |  |  |  |  |
| Soak |  |  |  |  |  |  |  |

## Bottleneck analysis

Describe observations:

- CPU/memory saturation
- DB contention (locks, slow queries)
- cache hit ratio
- network/egress

Links to dashboards/log queries:

- ___

## Resilience tests (during load)

| Test | Method | Expected | Observed | Pass/Fail | Evidence |
|---|---|---|---|---:|---|
| Service restart | restart pods/instances | graceful recovery |  |  |  |
| Dependency failure | simulate cache outage | degraded mode |  |  |  |

## Capacity conclusion

- **Does system meet 2x expected production load?** Yes/No
- **Primary limiting component:** ___
- **Recommended changes:** ___

## Open issues / risks

| ID | Severity | Description | Owner | ETA |
|---|---:|---|---|---|
|  |  |  |  |  |
