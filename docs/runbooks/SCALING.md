# Scaling Runbook

## Overview

The application scales primarily via ECS task auto-scaling.

## Auto-Scaling Policies

Defined in `infrastructure/auto-scaling.tf`.

Key triggers:
- CPU > 75% for 2 periods → scale up
- Memory > 80% for 2 periods → scale up
- CPU < 25% for 2 periods → scale down
- RequestCountPerTarget > 1000 → scale up

## Manual Scaling

### Scale ECS Tasks

```bash
aws ecs update-service \
  --cluster <cluster> \
  --service <service> \
  --desired-count <n>

aws ecs wait services-stable --cluster <cluster> --services <service>
```

### Scale RDS

- For urgent needs, scale up instance class
- Plan maintenance window
- Monitor failover impact

### Scale Redis

- Increase node type
- Consider replication/cluster mode

## Capacity Planning

- Monitor request rate trends
- Monitor p95 latency and error rate
- Perform load tests before large campaigns

## Cost Optimization

- Use Fargate Spot for non-production workloads
- Right-size RDS and Redis
- Schedule non-prod scaling down off-hours

## Monitoring During Scaling

- Verify no error spikes
- Ensure target group health remains stable
- Confirm response times improve

## Troubleshooting

- If scaling does not occur, verify app autoscaling target and policies
- Check CloudWatch alarms
- Confirm ECS service is registered correctly
