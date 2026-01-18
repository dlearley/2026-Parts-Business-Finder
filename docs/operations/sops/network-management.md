---
title: Network Management SOP
status: active
version: 1.0.0
last_updated: 2024-05-20
severity: medium
---

# Network Management SOP

## Purpose
Procedures for managing cluster networking, firewalls, and external access.

## Ingress Configuration Updates
- All ingress changes must be made via Helm charts or K8s manifests.
- Verify new routes in staging before applying to production.

## Firewall & Security Group Updates
1. Identify the required port and protocol.
2. Update Terraform configuration for the specific Security Group.
3. Apply changes and verify connectivity using `nc` or `telnet`.

## VPN Access Management
- Users must use the corporate VPN to access the Kubernetes API and internal dashboards.
- Troubleshoot VPN connectivity by checking client logs and ensuring the user is in the correct LDAP group.

## CDN Management
- Cache clearing: Use the Cloud Console or API to purge specific paths.
- WAF Rules: Review blocked requests monthly to tune rules.
