# Lab 3: Failover & Failback Procedures

## Overview

Practice disaster recovery procedures including failover to replica and failback to primary.

**Duration**: 90 minutes  
**Difficulty**: Advanced

## Exercise 1: Simulate Primary Database Failure

### Scenario
Primary database has failed. Execute failover to replica.

```bash
# 1. Verify current primary
psql -h $PRIMARY_DB -c "SELECT pg_is_in_recovery();"
# Should return: f (false = primary)

# 2. Simulate primary failure
# (Instructor will simulate)

# 3. Detect failure
curl https://staging.example.com/health/db
# Should fail

# 4. Execute failover
# Promote replica to primary
pg_ctl promote -D /var/lib/postgresql/data

# 5. Update application connection string
kubectl set env deployment/app-deployment DATABASE_HOST=$REPLICA_DB -n staging

# 6. Verify connectivity
curl https://staging.example.com/health/db
```

## Exercise 2: Failback to Original Primary

Once original primary is recovered:

```bash
# 1. Configure original primary as replica
# 2. Let it catch up
# 3. Promote back to primary when ready
# 4. Update application connection strings
# 5. Verify normal operations
```

**RTO Achieved**: _______  
**RPO Achieved**: _______
