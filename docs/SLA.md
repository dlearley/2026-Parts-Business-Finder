# Service Level Agreement (SLA)

## Commitments

### Availability

**Target:** 99.95% uptime

- Calculated monthly
- Excludes planned maintenance
- Measured via ALB health checks

**Allowable Downtime:**
- Per month: ~21 minutes
- Per year: ~4.38 hours

### Performance

**Response Time (P95):** < 500ms

- Measured at API endpoints
- Excludes third-party API latency

**Response Time (P99):** < 1000ms

### Error Rate

**Target:** < 0.1%

- HTTP 5xx errors
- Application exceptions
- Database errors

## Monitoring

- Real-time dashboards: CloudWatch
- Alerting: CloudWatch Alarms → PagerDuty/Slack
- APM: DataDog/New Relic (optional)

## Reporting

Monthly SLA report includes:
- Actual uptime percentage
- Number and duration of incidents
- P95/P99 latency metrics
- Error rate
- SLA credits (if applicable)

## Maintenance Windows

Planned maintenance:
- Scheduled during low-traffic periods
- 48-hour advance notice
- Typically 2am-4am EST
- Excluded from SLA calculations

## SLA Credits

If uptime falls below 99.95%, customers are eligible for service credits:

- 99.5% - 99.95%: 10% credit
- 99.0% - 99.5%: 25% credit
- < 99.0%: 50% credit

## Incident Priority Levels

**P0 - Critical:**
- Complete service outage
- Data breach
- Response: 5 minutes
- Resolution target: 1 hour

**P1 - High:**
- Partial outage (>25% users affected)
- Severe performance degradation
- Response: 15 minutes
- Resolution target: 4 hours

**P2 - Medium:**
- Minor service disruption
- Performance degradation
- Response: 1 hour
- Resolution target: 24 hours

**P3 - Low:**
- Cosmetic issues
- Documentation errors
- Response: 8 hours
- Resolution target: 7 days

## Escalation

1. On-call engineer (PagerDuty)
2. Engineering manager
3. VP Engineering
4. CTO

## Related Documents

- [Operations Manual](OPERATIONS.md)
- [Incident Response Runbook](runbooks/INCIDENT_RESPONSE.md)
