# Alerting Setup

Alerts are managed by Prometheus Alertmanager.

## Alerting Rules

Defined in `ops/prometheus-rules.yml`. Key alerts include:

- **HighErrorRate**: Triggered if 5xx errors > 5% for 2 minutes.
- **HighLatency**: Triggered if p99 latency > 1s for 5 minutes.
- **DatabaseDown**: Triggered if the database health check fails.

## Notifications

To configure Slack or Email notifications, update the Alertmanager configuration (not covered in this repo's primary config, usually part of infrastructure setup).

### Slack Example Configuration

```yaml
receivers:
- name: 'slack-notifications'
  slack_configs:
  - channel: '#alerts'
    api_url: 'https://hooks.slack.com/services/...'
    text: "{{ range .Alerts }}{{ .Annotations.summary }}\n{{ .Annotations.description }}\n{{ end }}"
```

## Escalation Policy

1.  **Critical Alerts**: Slack notification + PagerDuty (if configured).
2.  **Warning Alerts**: Slack notification only.
