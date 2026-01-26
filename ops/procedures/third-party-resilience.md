# Third-Party Integration Monitoring & Resilience

## What to monitor (per partner)
- Availability / uptime
- p95 latency
- Timeout rate
- Error rate by type (4xx vs 5xx)
- Circuit breaker open rate (if implemented)
- Retry volume

## Operational actions
- Increase timeouts only if justified; otherwise timeouts protect your system.
- Use retries with jitter and caps.
- Implement fallback behavior for non-critical integrations.

## Incident playbook
1. Confirm partner degradation via metrics and external status.
2. Enable graceful degradation (feature flags / fallbacks).
3. Reduce outbound load (rate limit, stop non-essential calls).
4. Communicate customer impact transparently.

## Post-incident
- Update partner baseline and alert thresholds.
- Capture lessons learned and adjust resilience settings.
