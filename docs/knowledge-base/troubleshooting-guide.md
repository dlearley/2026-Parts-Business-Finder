# Troubleshooting Guide

## Common Issues and Solutions

### Deployment Issues

#### Issue: Pods Not Starting
**Symptoms**: Pods in Pending or CrashLoopBackOff state

**Diagnosis**:
```bash
kubectl describe pod [pod-name] -n production
kubectl logs [pod-name] -n production
```

**Common Causes**:
- Insufficient resources
- Image pull errors  
- Configuration errors
- Failed health checks

**Solutions**:
- Check resource availability
- Verify image exists
- Check environment variables
- Review health check configuration

---

### Database Issues

#### Issue: High Database Load
**Symptoms**: Slow queries, high CPU on database

**Diagnosis**:
```sql
SELECT * FROM pg_stat_activity WHERE state = 'active';
SELECT query, calls, mean_time FROM pg_stat_statements ORDER BY mean_time DESC LIMIT 10;
```

**Solutions**:
- Identify and optimize slow queries
- Add indexes
- Scale database
- Implement caching

---

### Performance Issues

#### Issue: High Response Time
**Symptoms**: P95 latency > SLO

**Diagnosis**:
- Check APM traces
- Review database query times
- Check cache hit rate
- Check external service latency

**Solutions**:
- Optimize slow endpoints
- Add caching
- Scale horizontally
- Optimize database queries

---

## Diagnostic Commands

### Application
```bash
# Check pods
kubectl get pods -n production

# Check logs
kubectl logs -l app=main-app --tail=100 -n production

# Check resources
kubectl top pods -n production
```

### Database
```bash
# Connect to database
psql -h $DB_HOST -U $DB_USER -d $DB_NAME

# Check connections
SELECT count(*) FROM pg_stat_activity;

# Check slow queries
SELECT * FROM pg_stat_statements ORDER BY mean_time DESC LIMIT 10;
```

### Network
```bash
# Test connectivity
curl -I https://api.example.com/health

# Check DNS
dig example.com

# Test SSL
openssl s_client -connect example.com:443
```

## Related Documents
- [FAQ](./faq.md)
- [Known Issues](./known-issues.md)
- [Incident Response Runbook](../runbooks/incident-response.md)
