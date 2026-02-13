# Rollback Plan

**Platform:** 2026-Parts-Business-Finder  
**Phase:** 14.2.3 - Rollback Procedures  
**Version:** 2.0.0

---

## Overview

This document defines the rollback procedures to be executed in case of critical issues during or after the production launch.

---

## Rollback Triggers

### Immediate Rollback Required (P1)

| Condition | Threshold | Detection |
|-----------|-----------|-----------|
| Error Rate | > 5% | Monitoring alert |
| Latency | > 1000ms p95 | Monitoring alert |
| Customer Complaints | Multiple similar issues | Support tickets |
| Data Corruption | Any detected | Monitoring/Alerts |
| Security Incident | Any detected | Security monitoring |
| Service Unavailable | > 1 minute | Health checks |
| Payment Processing Failure | Any | Transaction monitoring |

### Conditional Rollback (P2)

| Condition | Threshold | Action |
|-----------|-----------|--------|
| Error Rate | 1-5% | Evaluate for 15 min |
| Latency | 500-1000ms p95 | Evaluate for 30 min |
| Feature Malfunction | Non-critical | Hotfix vs rollback |
| Performance Degradation | Noticeable | Monitor trend |

### Rollback Decision Authority

| Scenario | Decision Maker |
|----------|----------------|
| P1 incident | On-Call Engineer (immediate) |
| P2 degradation | Engineering Lead (< 30 min) |
| Business impact | Launch Lead + Product Manager |
| Major incident | Executive Sponsor |

---

## Rollback Procedures

### Option 1: Blue-Green Rollback (Fastest - < 2 min)

**Use When:**
- Deployment completed < 1 hour ago
- Blue environment still running
- Database schema compatible

```bash
#!/bin/bash
# rollback-blue-green.sh
# Immediate rollback using blue-green deployment

set -e

echo "🚨 Initiating Blue-Green Rollback..."
echo "Timestamp: $(date)"
echo "Initiated by: $(whoami)"
echo ""

# Confirm rollback
read -p "Are you sure you want to rollback? (yes/no): " confirm
if [ "$confirm" != "yes" ]; then
  echo "Rollback cancelled"
  exit 1
fi

# Log the rollback action
echo "$(date): Rollback initiated by $(whoami)" >> /var/log/parts-finder-rollbacks.log

# Switch traffic back to blue (stable) environment
echo "Switching traffic to blue environment..."
kubectl patch svc parts-finder-api -n parts-finder \
  --type merge \
  -p '{"spec":{"selector":{"environment":"blue"}}}'

# Verify the change
sleep 5
echo "Verifying service configuration..."
kubectl get svc parts-finder-api -n parts-finder -o jsonpath='{.spec.selector.environment}'
echo ""

# Wait for traffic shift
echo "Waiting for traffic shift (30 seconds)..."
sleep 30

# Run validation tests
echo "Running validation tests..."
./scripts/validate-deployment.sh --environment blue

if [ $? -eq 0 ]; then
  echo ""
  echo "✅ Rollback complete - Traffic now routing to blue environment"
  echo "Green environment can be investigated and fixed offline"
  
  # Update status page
  ./scripts/update-status-page.sh \
    --status resolved \
    --message "Service has been restored. We identified an issue with the deployment and have rolled back to the previous stable version."
  
  # Notify team
  ./scripts/notify-slack.sh \
    --channel "#incidents" \
    --message "🚨 Rollback complete. Platform restored to previous version. Please check #incidents for details."
else
  echo ""
  echo "❌ Rollback validation failed - Manual intervention required"
  exit 1
fi
```

---

### Option 2: Kubernetes Rollback (5-10 min)

**Use When:**
- Rolling deployment used
- Need to rollback to previous replica set
- Blue-green not available

```bash
#!/bin/bash
# rollback-kubernetes.sh
# Rollback to previous Kubernetes deployment revision

set -e

echo "🚨 Initiating Kubernetes Rollback..."
echo "Timestamp: $(date)"
echo ""

# Get current revision
CURRENT_REVISION=$(kubectl rollout history deployment/parts-finder-api -n parts-finder | tail -1 | awk '{print $1}')
echo "Current revision: $CURRENT_REVISION"

# Show rollout history
echo "Rollout history:"
kubectl rollout history deployment/parts-finder-api -n parts-finder

# Confirm rollback
read -p "Rollback to previous revision? (yes/no): " confirm
if [ "$confirm" != "yes" ]; then
  echo "Rollback cancelled"
  exit 1
fi

# Perform rollback
echo "Rolling back..."
kubectl rollout undo deployment/parts-finder-api -n parts-finder

# Wait for rollback to complete
echo "Waiting for rollback to complete..."
kubectl rollout status deployment/parts-finder-api -n parts-finder --timeout=300s

# Verify rollback
NEW_REVISION=$(kubectl rollout history deployment/parts-finder-api -n parts-finder | tail -1 | awk '{print $1}')
echo "Rolled back to revision: $NEW_REVISION"

# Validate deployment
./scripts/validate-deployment.sh

echo ""
echo "✅ Kubernetes rollback complete"
```

---

### Option 3: Database Rollback (If needed)

**Use When:**
- Database migration caused issues
- Data corruption detected
- Schema incompatible with rollback

**⚠️ WARNING:** This is a destructive operation. All data changes since migration will be lost.

```bash
#!/bin/bash
# rollback-database.sh
# Restore database from pre-deployment snapshot

set -e

echo "🚨 DATABASE ROLLBACK - DESTRUCTIVE OPERATION 🚨"
echo "Timestamp: $(date)"
echo ""
echo "WARNING: This will restore the database to the state before deployment."
echo "All data changes since deployment will be LOST."
echo ""

# Require double confirmation
echo "This is a DESTRUCTIVE operation."
read -p "Type 'DESTROY' to confirm database rollback: " confirm
if [ "$confirm" != "DESTROY" ]; then
  echo "Database rollback cancelled"
  exit 1
fi

read -p "Are you absolutely sure? Type 'YES' to proceed: " confirm2
if [ "$confirm2" != "YES" ]; then
  echo "Database rollback cancelled"
  exit 1
fi

echo "Initiating database rollback..."

# Get snapshot identifier
SNAPSHOT_ID="pre-deployment-$(date +%Y%m%d)"
echo "Using snapshot: $SNAPSHOT_ID"

# Create new instance from snapshot
echo "Creating new database instance from snapshot..."
aws rds restore-db-instance-from-db-snapshot \
  --db-instance-identifier parts-finder-prod-rollback \
  --db-snapshot-identifier $SNAPSHOT_ID \
  --db-instance-class db.r5.xlarge \
  --no-multi-az

# Wait for instance to be available
echo "Waiting for database instance to be available..."
aws rds wait db-instance-available \
  --db-instance-identifier parts-finder-prod-rollback

# Get new endpoint
NEW_ENDPOINT=$(aws rds describe-db-instances \
  --db-instance-identifier parts-finder-prod-rollback \
  --query 'DBInstances[0].Endpoint.Address' \
  --output text)

echo "New database endpoint: $NEW_ENDPOINT"

# Update application to use restored database
echo "Updating application configuration..."
kubectl set env deployment/parts-finder-api \
  DATABASE_HOST=$NEW_ENDPOINT \
  -n parts-finder

# Wait for rollout
kubectl rollout status deployment/parts-finder-api -n parts-finder

# Validate connectivity
echo "Validating database connectivity..."
kubectl exec -n parts-finder deployment/parts-finder-api -- \
  node -e "require('./db').query('SELECT 1').then(() => console.log('OK')).catch((e) => { console.error(e); process.exit(1) })"

echo ""
echo "✅ Database rollback complete"
echo "Old database instance can be deleted after verification period"
```

---

### Option 4: Feature Flag Rollback (Fastest - < 30 sec)

**Use When:**
- Issue is isolated to specific feature
- Feature flags are implemented
- Want to disable without full rollback

```bash
#!/bin/bash
# rollback-feature-flags.sh
# Disable problematic features via feature flags

echo "⚡ Feature Flag Rollback..."
echo "Timestamp: $(date)"
echo ""

# List available feature flags
echo "Available feature flags:"
curl -s "${API_URL}/admin/feature-flags" \
  -H "Authorization: Bearer ${ADMIN_TOKEN}" | jq .

# Disable specific features
echo "Disabling new features..."

# Example: Disable new search
curl -X POST "${API_URL}/admin/feature-flags/new-search/disable" \
  -H "Authorization: Bearer ${ADMIN_TOKEN}"

# Example: Disable new checkout flow
curl -X POST "${API_URL}/admin/feature-flags/new-checkout/disable" \
  -H "Authorization: Bearer ${ADMIN_TOKEN}"

# Verify flags are disabled
echo "Verifying feature flags..."
curl -s "${API_URL}/admin/feature-flags" \
  -H "Authorization: Bearer ${ADMIN_TOKEN}" | jq .

echo ""
echo "✅ Feature flags updated - Problematic features disabled"
```

---

## Rollback Communication

### Immediate Team Notification

```bash
#!/bin/bash
# notify-rollback.sh

CHANNEL="#incidents"
MESSAGE="🚨 ROLLBACK INITIATED 🚨

Initiated by: $(whoami)
Time: $(date)
Reason: [To be filled]
Impact: [To be filled]

Bridge: [Link]
Incident Doc: [Link]

@channel All hands requested"

./scripts/notify-slack.sh --channel "$CHANNEL" --message "$MESSAGE"
```

### Status Page Update

```bash
#!/bin/bash
# Update status page during rollback

curl -X POST https://api.statuspage.io/v2/pages/$PAGE_ID/incidents \
  -H "Authorization: OAuth $API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "incident": {
      "name": "Service Degradation - Rollback in Progress",
      "status": "in_progress",
      "impact": "major",
      "components": ["API", "Website"],
      "message": "We have identified an issue with the latest deployment and are performing a rollback to restore service. We expect service to be restored within 10 minutes."
    }
  }'
```

### Post-Rollback Communication

#### Internal

```
Subject: Rollback Complete - Post-Mortem Scheduled

Team,

A rollback was executed at [TIME] due to [REASON].

Status: ✅ Complete
Duration: [DURATION]
Impact: [IMPACT DESCRIPTION]

Current State:
- Platform is stable on previous version
- All services operational
- Monitoring normal levels

Next Steps:
1. Investigation ongoing in #incidents
2. Post-mortem scheduled for [TIME]
3. Fix development in progress

Thank you for the quick response.

[Launch Lead]
```

#### External (Customers)

```
Subject: Service Restored

We've resolved the service issues experienced earlier.

What happened:
[Customer-friendly explanation]

What we did:
[Actions taken]

What's next:
[Next steps]

We apologize for any inconvenience.

[Support Team]
```

---

## Rollback Checklist

### Before Rollback
- [ ] Confirm rollback is necessary
- [ ] Notify launch team
- [ ] Open incident document
- [ ] Update status page
- [ ] Identify rollback method

### During Rollback
- [ ] Execute rollback procedure
- [ ] Monitor progress
- [ ] Validate success
- [ ] Communicate status

### After Rollback
- [ ] Confirm all systems operational
- [ ] Close incident (if resolved)
- [ ] Schedule post-mortem
- [ ] Document lessons learned
- [ ] Update runbooks if needed

---

## Rollback Testing

### Monthly Rollback Drill

```bash
#!/bin/bash
# rollback-drill.sh
# Test rollback procedures monthly

echo "🧪 Rollback Drill - $(date)"
echo ""

# Test blue-green switch
echo "Testing blue-green switch..."
./scripts/rollback-blue-green.sh --dry-run

# Test Kubernetes rollback
echo "Testing Kubernetes rollback..."
kubectl rollout history deployment/parts-finder-api -n parts-finder

# Test feature flags
echo "Testing feature flag toggle..."
curl -s "${API_URL}/admin/feature-flags" \
  -H "Authorization: Bearer ${ADMIN_TOKEN}" > /dev/null && echo "✅ Feature flags accessible"

# Verify backup availability
echo "Verifying backup availability..."
aws rds describe-db-snapshots \
  --db-snapshot-identifier "pre-deployment-$(date +%Y%m%d)" \
  --query 'DBSnapshots[0].Status'

echo ""
echo "Rollback drill complete"
```

---

## Sign-off

| Role | Name | Signature | Date |
|------|------|-----------|------|
| DevOps Lead | | | |
| SRE Lead | | | |
| DBA | | | |
| Engineering Lead | | | |

**Last Reviewed:** _________________

**Next Review:** _________________
