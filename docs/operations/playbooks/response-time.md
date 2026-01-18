---
title: Response Time Degradation Playbook
status: active
version: 1.0.0
last_updated: 2024-05-20
---

# Response Time Degradation Playbook

## Detection
- **Alert**: `P95_Latency_High` (> 500ms for API).

## Investigation Procedures
1. **Trace Analysis**: Use Jaeger or AWS X-Ray to find the slow segment of the request.
2. **Database Check**: Look for slow queries or lock contention.
3. **Downstream API**: Verify performance of external services (Stripe, etc.).
4. **Network Latency**: Check for inter-pod communication issues or cluster network congestion.

## Action Steps
1. **Cache Optimization**: Check Redis hit rates; increase TTL if possible.
2. **Circuit Breaking**: If a downstream service is slow, ensure circuit breakers are active to prevent cascading failure.
3. **Capacity Increase**: If latency is due to resource queuing, scale up the service.
