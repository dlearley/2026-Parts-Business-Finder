---
title: DDoS / Rate Limiting Attack Runbook
status: active
version: 1.0.0
last_updated: 2024-05-20
severity: critical
---

# DDoS / Rate Limiting Attack Runbook

## Detection & Confirmation
- **Symptoms**: High latency, 503 errors, massive spike in request volume.
- **Verification**: Check CDN/Load Balancer metrics for "Requests Per Second" (RPS).

## Rate Limiting Activation Procedures
1. **Application Level**: Enable or tighten middleware rate limits (e.g., `express-rate-limit`).
2. **Infrastructure Level**: Update Ingress NGINX annotations:
   ```yaml
   nginx.ingress.kubernetes.io/limit-rps: "50"
   ```

## IP Blocking/Allowlisting
- **Cloud WAF**: Add rules to block the offending CIDR blocks.
- **Iptables**: (If directly managing VMs) `iptables -A INPUT -s <ip> -j DROP`.

## CDN Configuration Updates
- Enable "Under Attack" mode (Cloudflare or equivalent).
- Increase caching TTL for common endpoints to reduce backend load.
- Block traffic from non-relevant geographic regions if the attack is localized.

## Monitoring During Mitigation
- Watch "Requests Blocked" vs "Requests Allowed" metrics.
- Monitor backend CPU and DB connection count.
- Keep in touch with the CDN provider's support team.

## Post-attack
- Review logs to identify the attack pattern.
- Permanently block malicious actors.
- Adjust baseline rate limits to prevent recurrence.
