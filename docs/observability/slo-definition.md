# SLI/SLO Definitions

## Service Level Indicators (SLIs)

1.  **Availability**: The percentage of successful (non-5xx) HTTP requests.
2.  **Latency**: The time taken to serve HTTP requests (p99).
3.  **Error Rate**: The ratio of 5xx errors to total requests.

## Service Level Objectives (SLOs)

| Service | Indicator | Target | Measurement Window |
| :--- | :--- | :--- | :--- |
| API | Availability | 99.9% | 30 days |
| API | Latency (p99) | < 500ms | 30 days |
| API | Latency (p95) | < 200ms | 30 days |
| API | Error Rate | < 0.1% | 30 days |

## Error Budget

- **Availability (99.9%)**: ~43 minutes of downtime per month.
- **Latency**: 0.1% of requests can exceed the p99 target.
