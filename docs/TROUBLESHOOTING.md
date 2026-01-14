# Troubleshooting Guide

## Deployment Issues

### CI Pipeline Failing

1. Check GitHub Actions logs
2. Identify failing job (lint/test/build/deploy)
3. Common causes:
   - TypeScript errors
   - Lint rule violations
   - Flaky tests
   - Missing secrets

### Docker Build Failing

- Verify `package.json` and lockfile exist
- Check Node version compatibility
- Ensure Prisma schema exists if Prisma is used
- Validate `.dockerignore` if present

### Staging Deployment Failing

- Check AWS credentials
- Verify ECS cluster/service names
- Verify target group health
- Review ECS task logs in CloudWatch

### Production Deployment Failing

- Check `ALB_LISTENER_ARN` and target group ARNs
- Verify inactive environment is healthy before switch
- Review deployment state files in `deployments/`

## Application Issues

### Health Checks Failing

- Confirm `/api/health` endpoint is returning HTTP 200
- Check database connectivity
- Check Redis connectivity
- Verify required environment variables

### High Error Rate

- Review error tracking (Sentry)
- Check recent deployments
- Verify database performance
- Check for upstream dependency failures

### Slow Response Times

- Identify if issue is CPU, memory, or database
- Check cache hit rate
- Review slow queries
- Confirm auto-scaling is responding

## Database Issues

### Connection Errors

- Check RDS instance status
- Verify security group rules
- Check connection pool configuration
- Identify long-running queries

### Migration Failures

- Verify migrations were tested on staging
- Review Prisma migration logs
- Restore from backup if required

## Cache Issues

### Redis Connection Errors

- Verify ElastiCache cluster status
- Check security groups
- Check network ACLs/subnets

### Low Cache Hit Rate

- Verify cache TTL and keys
- Identify cache invalidation issues
- Consider increasing Redis size

## Infrastructure Issues

### ALB Routing Problems

- Verify listener default action
- Check target group health
- Validate security groups

### ECS Tasks Not Starting

- Check task definition image
- Verify IAM execution role
- Check subnet/NAT connectivity

## Quick Commands

```bash
# Check ECS services
aws ecs list-services --cluster <cluster>
aws ecs describe-services --cluster <cluster> --services <service>

# Check ALB target health
aws elbv2 describe-target-health --target-group-arn <tg-arn>

# View logs
aws logs tail /ecs/parts-finder-production --follow

# Backup DB
./scripts/backup/backup-database.sh production

# Rollback
./scripts/deploy/auto-rollback.sh
```

## Escalation

If you cannot resolve the issue within 15 minutes:

1. Notify on-call engineer
2. Open incident in `#incidents`
3. Provide:
   - deployment version
   - error logs
   - dashboard screenshots
   - steps attempted
