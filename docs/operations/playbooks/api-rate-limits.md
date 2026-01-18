---
title: API Rate Limit Breaches Playbook
status: active
version: 1.0.0
last_updated: 2024-05-20
---

# API Rate Limit Breaches Playbook

## Detection
- **Alert**: `RateLimitExceeded_429`.

## Investigation
1. **Identify Client**: Is it a specific user, a bot, or a bug in our own frontend/mobile app?
2. **Endpoint**: Which endpoint is being hit?

## Actions
1. **Adjust Thresholds**: If it's legitimate traffic, increase the rate limit.
2. **IP Block**: If it's a malicious bot, block the IP in the WAF.
3. **Notify User**: If it's a partner/customer, notify them of their usage.
