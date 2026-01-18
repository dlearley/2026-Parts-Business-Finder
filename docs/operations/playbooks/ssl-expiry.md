---
title: SSL/TLS Certificate Expiry Playbook
status: active
version: 1.0.0
last_updated: 2024-05-20
---

# SSL/TLS Certificate Expiry Playbook

## Detection
- **Alert**: `SSLCertExpiryWarning` (< 30 days, < 14 days, < 7 days).

## Investigation
1. **Check Certificate**: `openssl s_client -connect example.com:443 | openssl x509 -noout -dates`.
2. **Auto-renewal Check**: Check `cert-manager` logs or AWS ACM status.

## Actions
1. **Manual Renewal**: Trigger the renewal process in the CA portal.
2. **Update Secrets**: Apply the new certificate to the K8s secrets (see [Secrets SOP](../sops/secrets-configuration-management.md)).
3. **Verify**: Check the site in a browser and via CLI to ensure the new cert is served.
