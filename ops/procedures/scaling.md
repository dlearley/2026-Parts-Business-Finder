# Scaling Procedure (Manual + Autoscaling Readiness)

## Pre-checks
- Identify the bottleneck: CPU, memory, DB connections, queue depth, upstream dependency.
- Confirm if the issue is load-driven vs bug/regression.

## Manual scale out (generic)
1. Increase replicas/instances for the affected service.
2. Confirm health checks passing.
3. Monitor:
   - p95 latency
   - 5xx rate
   - saturation metrics
4. Roll back scaling change if no improvement and investigate alternate causes.

## Autoscaling readiness checklist
- [ ] Autoscaling policies configured for core services
- [ ] Cooldowns and stabilization windows prevent thrash
- [ ] Scaling triggers aligned with customer-impact metrics
- [ ] Documented manual override procedure
- [ ] Tested in non-production

## Escalate if
- Scaling does not reduce customer impact within 10–15 minutes
- DB becomes the bottleneck (connection saturation, lock waits)
