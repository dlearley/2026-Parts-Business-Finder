# Business Continuity & Disaster Recovery

## Overview

This document outlines the business continuity and disaster recovery procedures for Parts Business Finder, including backup and restore procedures, failover activation checklists, RTO/RPO targets, disaster recovery testing schedules, and recovery prioritization.

---

## Business Continuity Objectives

### Primary Objectives

1. **Minimize Downtime:** Ensure critical services are restored within defined RTO targets
2. **Minimize Data Loss:** Ensure data loss is within defined RPO targets
3. **Maintain Operations:** Enable business operations to continue during disruptions
4. **Protect Reputation:** Maintain customer trust and brand reputation
5. **Compliance:** Meet regulatory and contractual obligations

### Critical Success Factors

- Well-documented and tested procedures
- Clearly defined roles and responsibilities
- Regular testing and validation of DR plans
- Clear communication during incidents
- Continuous improvement based on lessons learned

---

## RTO/RPO Targets

### Recovery Time Objective (RTO)

**Definition:** Maximum acceptable time to restore a system after a failure.

| System | P0 RTO | P1 RTO | P2 RTO | Notes |
|--------|--------|--------|--------|-------|
| API Gateway | 15 min | 30 min | 1 hour | Load balancer failover available |
| Application Servers | 30 min | 1 hour | 2 hours | Auto-scaling can provision new instances |
| Database (Primary) | 30 min | 1 hour | 4 hours | Failover to standby required |
| Database (Read Replicas) | 1 hour | 2 hours | 8 hours | Can serve from other replicas |
| Cache System (Redis) | 15 min | 30 min | 1 hour | Can rebuild from database |
| Search Engine (Elasticsearch) | 30 min | 1 hour | 2 hours | Can rebuild from database |
| File Storage (S3) | 1 hour | 2 hours | 4 hours | Multi-region replication |
| Message Queue (RabbitMQ) | 30 min | 1 hour | 2 hours | Messages persist in queue |
| Authentication Service | 15 min | 30 min | 1 hour | Critical for all operations |
| Third-party Integrations | 2 hours | 4 hours | 8 hours | Dependent on external providers |

### Recovery Point Objective (RPO)

**Definition:** Maximum acceptable amount of data loss measured in time.

| System/Data | P0 RPO | P1 RPO | P2 RPO | Backup Frequency |
|-------------|--------|--------|--------|------------------|
| Customer Data | < 1 min | < 5 min | < 15 min | Continuous replication |
| Order Transactions | < 1 min | < 5 min | < 15 min | Continuous replication |
| Inventory Records | < 5 min | < 15 min | < 30 min | Every 5 minutes |
| User Activity Logs | < 15 min | < 1 hour | < 4 hours | Every 15 minutes |
| Search Indexes | < 5 min | < 15 min | < 1 hour | Every 5 minutes |
| Cache Data | N/A | N/A | N/A | Ephemeral, can rebuild |
| Analytics Data | < 1 hour | < 4 hours | < 24 hours | Every hour |
| Configuration Data | < 1 min | < 5 min | < 15 min | Git + database backup |
| File Uploads | < 5 min | < 15 min | < 1 hour | S3 cross-region replication |
| Code Repository | < 1 min | < 1 min | < 1 min | Continuous backup |

---

## System Architecture for Disaster Recovery

### Multi-Region Deployment

**Primary Region:** us-east-1 (Northern Virginia)
**Secondary Region:** us-west-2 (Oregon)
**Tertiary Region:** eu-west-1 (Ireland) - for European customers

### Failover Strategy

**Active-Active Configuration:**
- API Gateway: Active in both regions with DNS load balancing
- Application Servers: Auto-scaling in both regions
- Database: Primary in us-east-1, synchronous replica in us-west-2
- Cache: Clustered across both regions
- Search: Clustered across both regions
- File Storage: Cross-region replication enabled

**Failover Triggers:**
- Complete region failure detected
- Primary database failure > 30 minutes
- Network partition lasting > 15 minutes
- Manual failover initiated by Engineering Lead or VP Engineering

---

## Backup and Restore Procedures

### Database Backup Strategy

#### PostgreSQL Backup Schedule

**Primary Database (us-east-1):**
- **Continuous WAL archiving:** Every change captured in real-time
- **Full base backup:** Daily at 2:00 AM UTC
- **Point-in-time recovery (PITR):** Available for any point in last 30 days
- **Retention:** Keep 30 days of backups in region, 90 days in cold storage

**Secondary Database (us-west-2):**
- **Streaming replication:** Continuous from primary
- **Full backup:** Daily at 2:00 AM UTC (independent of primary)
- **Retention:** Keep 30 days of backups

**Backup Storage:**
- Region-local backup storage: First 30 days
- Cross-region backup replication: Daily to us-west-2 and eu-west-1
- Long-term archival: After 90 days, move to Glacier cold storage

#### Backup Commands

**Take Full Base Backup:**
```bash
# Using pg_basebackup
pg_basebackup -h localhost -D /var/lib/postgresql/backups/base_$(date +%Y%m%d) \
  -P -U postgres -Ft -z -Xs -c fast

# Using pg_dump (logical backup)
pg_dump -h localhost -U postgres -F c -b -v -f \
  /var/lib/postgresql/backups/dump_$(date +%Y%m%d).db postgres
```

**Restore from Backup:**
```bash
# Stop PostgreSQL
sudo systemctl stop postgresql

# Restore base backup
tar -xzf /var/lib/postgresql/backups/base_20240115.tar.gz -C /var/lib/postgresql/data

# Restore to specific point in time using PITR
# Create recovery.conf
echo "restore_command = 'cp /var/lib/postgresql/wal/%f %p'" > /var/lib/postgresql/data/recovery.conf
echo "recovery_target_time = '2024-01-15 14:30:00 UTC'" >> /var/lib/postgresql/data/recovery.conf

# Start PostgreSQL
sudo systemctl start postgresql
```

**Verify Backup Integrity:**
```bash
# Verify WAL files
pg_verifybackup /var/lib/postgresql/backups/base_20240115

# Check backup size and timestamp
ls -lh /var/lib/postgresql/backups/

# Test restore on staging server
# (Procedures documented in runbooks)
```

#### Backup Monitoring

**Alerts Configured:**
- Backup failure: P1 alert immediately
- Backup running > 2 hours: P2 alert
- WAL archiving delayed > 5 minutes: P2 alert
- Backup storage approaching 90% capacity: P2 alert
- No backup in last 26 hours: P1 alert

### Application Backup Strategy

#### Code Repository (Git)

**Git Backup Strategy:**
- GitHub serves as primary remote
- Mirror to GitLab (secondary remote) every hour
- Automated backup to internal storage daily
- GitLab provides additional redundancy

**Backup Verification:**
- Daily verification of GitLab mirror sync
- Weekly verification of backup integrity
- Monthly test restore of critical repositories

#### Configuration Backups

**Kubernetes Configurations:**
- All manifests stored in Git repository
- Terraform state stored in encrypted S3 bucket with versioning
- Secrets stored in AWS Secrets Manager with rotation

**Application Configuration:**
- Database-stored configs backed up with DB backups
- Environment variables documented in runbooks
- ConfigMap/Secret objects backed up with kubectl

```bash
# Export all Kubernetes resources
kubectl get all,configmaps,secrets -n production -o yaml > backup_k8s_$(date +%Y%m%d).yaml

# Backup Terraform state
aws s3 sync s3://partsfinder-terraform-state /backup/terraform-state

# Backup secrets
aws secretsmanager list-secrets --query 'SecretList[?Name!=`null`].Name' --output text | \
  xargs -I {} sh -c 'aws secretsmanager get-secret-value --secret-id {} --query SecretString --output text > /backup/secrets/{}.json'
```

### File Storage Backup

**S3 Backup Strategy:**
- **Versioning:** Enabled on all production S3 buckets
- **Cross-region replication:** Replicate to us-west-2 daily
- **Lifecycle policy:** Move to Glacier after 90 days, delete after 7 years
- **Data integrity:** S3 integrity checks automatically verify all objects

**Restore Procedure:**
```bash
# List object versions to find previous version
aws s3api list-object-versions --bucket partsfinder-uploads --prefix customer123/

# Restore specific version
aws s3api copy-object \
  --bucket partsfinder-uploads \
  --copy-source partsfinder-uploads/customer123/file.jpg?versionId=abc123 \
  --key customer123/file_restored.jpg

# Restore from Glacier
aws s3api restore-object \
  --bucket partsfinder-uploads \
  --key customer123/file.jpg \
  --restore-request '{"Days": 30}'
```

---

## Failover Procedures

### Pre-Failover Checklist

**Before Initiating Failover:**
- [ ] Confirm the severity and scope of the incident
- [ ] Verify that failover is the appropriate solution
- [ ] Notify all stakeholders of planned failover
- [ ] Confirm that secondary region is healthy and ready
- [ ] Verify that DNS TTL settings allow quick propagation
- [ ] Prepare rollback plan in case failover fails
- [ ] Assign incident commander and document everything

### Database Failover

#### Manual Failover to Secondary (Promote Replica)

```bash
# Step 1: Stop all application connections to primary
kubectl scale deployment api --replicas=0 -n production

# Step 2: Verify replica is in sync
kubectl exec -it postgres-replica -- psql -c "SELECT pg_is_in_recovery();"
# Should return 'f' after promotion

# Step 3: Stop replication on replica
kubectl exec -it postgres-replica -- psql -c "SELECT pg_promote();"

# Step 4: Update DNS to point to replica
# Update Route53 entry for database primary

# Step 5: Restart applications pointing to new primary
kubectl set env deployment/api DB_HOST=new-primary-db -n production
kubectl scale deployment api --replicas=10 -n production

# Step 6: Verify connectivity
kubectl exec -it api-xxx -- psql -h new-primary-db -U app_user -d postgres -c "SELECT version();"

# Step 7: Update monitoring to point to new primary
# Update Prometheus targets and Grafana dashboards

# Step 8: Set up new replica from former primary (after recovery)
```

**Estimated Time:** 15-30 minutes

### Application Failover

#### DNS-Based Failover to Secondary Region

```bash
# Step 1: Verify secondary region infrastructure is healthy
kubectl get pods -n production --context=us-west-2
kubectl get nodes --context=us-west-2

# Step 2: Scale up secondary region resources
kubectl scale deployment api --replicas=10 -n production --context=us-west-2
kubectl scale deployment web --replicas=6 -n production --context=us-west-2

# Step 3: Update DNS records
# Update Route53 for api.partsfinder.com and www.partsfinder.com

# Step 4: Wait for DNS propagation (monitor with dig)
watch -n 5 'dig api.partsfinder.com +short'

# Step 5: Monitor traffic shift in secondary region
kubectl top pods -n production --context=us-west-2

# Step 6: Scale down primary region if needed
kubectl scale deployment api --replicas=0 -n production --context=us-east-1
```

**Estimated Time:** 30-60 minutes (depends on DNS TTL)

### Failback Procedures

#### Failback to Primary Region After Recovery

```bash
# Step 1: Verify primary region is healthy
kubectl get nodes -n production --context=us-east-1

# Step 2: Ensure primary is fully synced from secondary
# For database: check replication lag
kubectl exec -it postgres-replica -- psql -c "SELECT now() - pg_last_xact_replay_timestamp();"

# Step 3: Scale up primary region
kubectl scale deployment api --replicas=10 -n production --context=us-east-1

# Step 4: Test primary region functionality
# Run smoke tests against primary region endpoints

# Step 5: Gradually shift traffic back using DNS or load balancer weights
# Update Route53 with weighted routing (e.g., 10% primary, 90% secondary)

# Step 6: Monitor for errors
# Gradually increase traffic to primary

# Step 7: Complete traffic shift to primary

# Step 8: Scale down secondary region
kubectl scale deployment api --replicas=2 -n production --context=us-west-2
```

---

## Disaster Recovery Testing Schedule

### Testing Types and Frequency

**Database Failover Test:**
- **Frequency:** Monthly
- **Duration:** 2-4 hours
- **Scope:** Promote replica in staging environment
- **Success Criteria:** All applications reconnect, no data loss

**Application Failover Test:**
- **Frequency:** Quarterly
- **Duration:** 4-8 hours
- **Scope:** Full DNS failover to secondary region (staging)
- **Success Criteria:** All services operational, minimal data loss

**Restore from Backup Test:**
- **Frequency:** Monthly
- **Duration:** 2-6 hours
- **Scope:** Restore database from last backup in staging
- **Success Criteria:** All data intact, applications functional

**Full DR Drill:**
- **Frequency:** Annually
- **Duration:** 1-2 days
- **Scope:** Complete system failover to secondary region
- **Success Criteria:** Full production failover and failback completed

### Testing Documentation

For each test, document:
1. Test plan and objectives
2. Participants and roles
3. Timeline and checkpoints
4. Issues encountered
5. Success/failure assessment
6. Lessons learned
7. Action items for improvement

### Test Results Tracking

| Test Type | Last Test Date | Result | Issues Found | Action Items |
|-----------|---------------|--------|--------------|--------------|
| Database Failover | 2024-01-10 | ✅ Pass | None | - |
| Application Failover | 2023-12-05 | ⚠️ Pass | DNS delay 15 min | Monitor DNS TTL |
| Backup Restore | 2024-01-05 | ✅ Pass | None | - |
| Full DR Drill | 2023-10-15 | ✅ Pass | 2 minor issues | See INC-2023-892 |

---

## Recovery Prioritization

### Priority Order for System Recovery

**Tier 1 - Critical (Restore First, RTO < 30 min)**
1. Database (primary and read replicas)
2. Authentication service
3. API gateway and core API services
4. Cache system (for authentication and sessions)

**Tier 2 - Important (Restore Next, RTO < 1 hour)**
5. Search engine
6. Message queue
7. Third-party integrations (payment, CRM)
8. Customer-facing web application

**Tier 3 - Supporting (Restore Last, RTO < 4 hours)**
9. Analytics and reporting
10. Internal tools and dashboards
11. Background job processors
12. Admin interfaces

### Data Recovery Prioritization

**Critical Data (Recover First, RPO < 1 min)**
- Customer accounts and authentication data
- Active orders and transactions
- Payment information
- Inventory status

**Important Data (Recover Next, RPO < 5 min)**
- Customer activity logs
- Search indexes
- Configuration data
- User preferences

**Supporting Data (Recover Last, RPO < 1 hour)**
- Analytics data
- Historical logs
- Archived data
- Temporary files

---

## Incident Response During Disaster

### Disaster Activation Criteria

**Declare Disaster When:**
- Primary region completely unavailable for > 15 minutes
- Primary database failure and unable to restore for > 30 minutes
- Network partition preventing communication between regions
- Security incident requiring complete system shutdown
- Physical disaster affecting data center (fire, flood, etc.)

**Disaster Declaration Authority:**
- CTO
- VP Engineering
- Engineering Lead (with CTO/VP approval)

### Disaster Response Team

**Disaster Commander (Primary):**
- CTO or VP Engineering
- Leads overall disaster response
- Makes final decisions on failover

**Technical Lead:**
- Engineering Lead or DevOps Lead
- Manages technical execution of failover
- Coordinates with infrastructure teams

**Communications Lead:**
- Product Owner or Communications Manager
- Manages all stakeholder communications
- Coordinates customer notifications

**Recovery Lead:**
- Database Administrator or Senior DevOps Engineer
- Manages data recovery and verification

**Support Lead:**
- Customer Support Manager
- Manages customer-facing support during disaster

### Disaster Response Procedure

**Phase 1: Assessment (First 15 minutes)**
1. Confirm disaster criteria are met
2. Assess impact on customers and business
3. Verify secondary region status
4. Declare disaster and activate response team
5. Notify all stakeholders

**Phase 2: Activation (15-60 minutes)**
1. Execute failover to secondary region
2. Monitor failover progress
3. Verify critical systems operational
4. Update status page
5. Begin customer communications

**Phase 3: Stabilization (1-4 hours)**
1. Ensure all critical systems operational
2. Verify data integrity
3. Monitor for secondary issues
4. Continue customer support
5. Assess business impact

**Phase 4: Recovery (4+ hours)**
1. Repair primary region infrastructure
2. Sync data from secondary
3. Plan and execute failback
4. Document lessons learned
5. Update DR procedures

---

## Business Continuity Plan (BCP)

### Business Functions Mapping to IT Systems

| Business Function | Critical IT Systems | Recovery Priority |
|-------------------|---------------------|-------------------|
| Customer Orders | API, Database, Payment Gateway | Tier 1 |
| Parts Search | API, Database, Search | Tier 1 |
| Inventory Management | Database, API | Tier 1 |
| Customer Support | CRM, Database | Tier 2 |
| Reporting/Analytics | Database, Analytics Pipeline | Tier 3 |
| Marketing | CMS, Database | Tier 3 |

### Manual Workaround Procedures

**If Critical Systems Are Down:**

**Order Processing:**
1. Use offline order forms
2. Record orders in spreadsheet
3. Process payments via phone/terminal
4. Enter orders into system when restored

**Parts Search:**
1. Use printed catalogs
2. Call parts specialists directly
3. Provide quotes via email
4. Update system when restored

**Inventory Management:**
1. Use physical inventory counts
2. Record movements in spreadsheet
3. Update system when restored
4. Reconcile with physical counts

---

## Documentation and Training

### Documentation Requirements

**Required Documents:**
- [ ] This Business Continuity & Disaster Recovery overview
- [ ] System-specific backup/restore procedures
- [ ] Failover procedures for each system
- [ ] Runbooks for disaster scenarios
- [ ] Contact information for all team members
- [ ] Vendor and service provider contacts

**Document Locations:**
- Primary: Git repository (this directory)
- Backup: Internal wiki
- Emergency: Printed copies in data center

### Training Requirements

**New Employee Training:**
- BCP/DR overview (1 hour)
- Failover procedures review (30 minutes)
- Emergency communication protocols (30 minutes)

**Annual Refresher Training:**
- All engineers: 2-hour refresher on DR procedures
- Leadership: 1-hour refresher on disaster declaration criteria
- Support team: 1-hour refresher on customer communications

**Drill Participation:**
- All engineers must participate in at least one DR drill per year
- Leadership must participate in full DR drill
- Support team must participate in customer communication drills

---

## Related Documents

- [Incident Classification Framework](../incidents/01-incident-classification-framework.md)
- [Incident Response Procedures](../incidents/02-incident-response-procedures.md)
- [Runbooks](../runbooks/)
- [Post-Incident Review Process](../incidents/05-post-incident-review-process.md)
