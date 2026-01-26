# Incident Classification Framework

## Overview

This document defines the incident classification framework for Parts Business Finder, including severity levels, impact assessment criteria, response time targets, and RTO/RPO definitions.

## Severity Levels

### P0 - Critical

**Definition:** System-wide outage or critical security incident with immediate and severe impact on all customers.

**Impact Criteria:**
- Complete service unavailability (API, frontend, or both)
- Data breach with confirmed customer data exposure
- Total loss of production database
- Critical security vulnerability actively being exploited
- Payment processing completely non-functional
- Authentication/authorization completely broken

**Examples:**
- All API endpoints returning 5xx errors
- Database cluster down with no failover
- Active ransomware attack
- Zero-day vulnerability under active exploitation
- Complete cloud region outage
- Authentication system completely inaccessible

**Response Time Targets:**
- Detection: < 1 minute (automated)
- Acknowledgment: < 5 minutes
- Initial response: < 15 minutes
- Resolution: < 1 hour for core services, < 4 hours for full restoration

**Escalation:**
- Immediate to Engineering Lead + DevOps Lead
- Notify CTO and VP Engineering within 15 minutes
- Executive notification within 30 minutes

**Communication:**
- Status page updated within 5 minutes
- Customer notification within 30 minutes
- Executive briefing within 1 hour

---

### P1 - High

**Definition:** Significant degradation or partial outage affecting multiple customers or critical functionality.

**Impact Criteria:**
- Major feature completely non-functional
- Performance degradation affecting >50% of users
- Critical third-party integration down (CRM, payment processor)
- Database performance severely degraded
- Search indexing lag > 1 hour
- High error rates (>25%) on critical endpoints
- Security incident with potential impact but not confirmed

**Examples:**
- Payment gateway failing intermittently
- Database queries timing out for >50% of requests
- Search service returning incomplete results
- CRM integration sync failing
- API rate limiting blocking legitimate traffic
- High CPU/memory usage causing timeouts

**Response Time Targets:**
- Detection: < 5 minutes (automated)
- Acknowledgment: < 15 minutes
- Initial response: < 30 minutes
- Resolution: < 4 hours

**Escalation:**
- Page on-call engineer immediately
- Escalate to team lead after 30 minutes if unacknowledged
- Notify Engineering Lead after 1 hour if unresolved

**Communication:**
- Status page updated within 15 minutes
- Customer notification for outages > 30 minutes
- Engineering leadership updated on resolution timeline

---

### P2 - Medium

**Definition:** Partial degradation affecting specific features or subset of customers.

**Impact Criteria:**
- Single non-critical feature non-functional
- Performance degradation affecting <50% of users
- Minor third-party integration issues
- Cache system partially degraded
- Search indexing lag < 1 hour
- Elevated error rates (10-25%) on secondary endpoints
- Security vulnerability discovered but not under active exploitation

**Examples:**
- User registration slow but functional
- Export features not working
- Background job queue delays
- Some search queries returning slowly
- Cache misses increased but service functional
- Scheduled report generation delays

**Response Time Targets:**
- Detection: < 15 minutes (automated or manual)
- Acknowledgment: < 1 hour
- Initial response: < 2 hours
- Resolution: < 24 hours

**Escalation:**
- Create incident ticket and assign to appropriate team
- Slack notification to team
- Escalate to team lead after 2 hours if no response

**Communication:**
- Status page update for outages > 1 hour
- Customer notification for outages > 4 hours if high-impact features

---

### P3 - Low

**Definition:** Minor issues with minimal customer impact or internal systems.

**Impact Criteria:**
- UI/UX bugs not affecting core functionality
- Internal tooling issues
- Documentation errors
- Low-severity security findings
- Minor performance improvements needed
- Log verbosity or alert tuning needed

**Examples:**
- Spelling errors in UI
- Internal dashboard not loading
- Outdated documentation
- Minor security finding in dependency (low CVSS score)
- Performance optimization opportunities
- Alert noise reduction

**Response Time Targets:**
- Detection: Variable (often manual)
- Acknowledgment: < 24 hours
- Initial response: < 48 hours
- Resolution: < 1 week

**Escalation:**
- Create ticket in backlog
- Assign during sprint planning
- No immediate paging required

**Communication:**
- No external communication required
- Internal team notification via daily standup

---

## Impact Assessment Matrix

| Impact Dimension | P0 | P1 | P2 | P3 |
|-----------------|----|----|----|----|
| **Customer Impact** | | | | |
| All customers affected | ✅ | | | |
| >50% customers affected | | ✅ | | |
| <50% customers affected | | | ✅ | |
| Minimal/No customer impact | | | | ✅ |
| **Service Availability** | | | | |
| 100% unavailable | ✅ | | | |
| Critical features unavailable | | ✅ | | |
| Non-critical features unavailable | | | ✅ | |
| Degraded but functional | | | ✅ | |
| **Data Impact** | | | | |
| Data loss (confirmed) | ✅ | | | |
| Potential data exposure | ✅ | ✅ | | |
| Data corruption | ✅ | | ✅ | |
| No data impact | | | | ✅ |
| **Business Impact** | | | | |
| Revenue impact >$10K/hour | ✅ | | | |
| Revenue impact >$1K/hour | | ✅ | | |
| Revenue impact <$1K/hour | | | ✅ | |
| No revenue impact | | | | ✅ |
| **Security Impact** | | | | |
| Active exploit/breach | ✅ | | | |
| Critical vulnerability | ✅ | | | |
| High vulnerability | | ✅ | | |
| Medium/Low vulnerability | | | ✅ | ✅ |

## RTO and RPO Definitions by System

### Recovery Time Objective (RTO)

**Definition:** The maximum acceptable time to restore a system after a failure or disruption.

#### RTO Targets by System:

| System | P0 RTO | P1 RTO | P2 RTO | Notes |
|--------|--------|--------|--------|-------|
| API Gateway | 15 min | 30 min | 1 hour | Load balancer failover available |
| Application Servers | 30 min | 1 hour | 2 hours | Auto-scaling can provision new instances |
| Database (Primary) | 30 min | 1 hour | 4 hours | Failover to standby required |
| Database (Read Replicas) | 1 hour | 2 hours | 8 hours | Can serve from other replicas |
| Cache System (Redis) | 15 min | 30 min | 1 hour | Can rebuild from database |
| Search Engine | 30 min | 1 hour | 2 hours | Can rebuild from database |
| File Storage | 1 hour | 2 hours | 4 hours | Multi-region replication |
| Message Queue | 30 min | 1 hour | 2 hours | Messages persist in queue |
| Third-party Integrations | 2 hours | 4 hours | 8 hours | Dependent on external providers |
| Authentication Service | 15 min | 30 min | 1 hour | Critical for all operations |

### Recovery Point Objective (RPO)

**Definition:** The maximum acceptable amount of data loss measured in time.

#### RPO Targets by System:

| System/Data | P0 RPO | P1 RPO | P2 RPO | Notes |
|-------------|--------|--------|--------|-------|
| Customer Data | < 1 min | < 5 min | < 15 min | Transactional replication |
| Order Transactions | < 1 min | < 5 min | < 15 min | Financial data critical |
| Inventory Records | < 5 min | < 15 min | < 30 min | Can reconcile with source |
| User Activity Logs | < 15 min | < 1 hour | < 4 hours | Can rebuild from events |
| Search Indexes | < 5 min | < 15 min | < 1 hour | Can rebuild from database |
| Cache Data | N/A | N/A | N/A | Ephemeral, can rebuild |
| Analytics Data | < 1 hour | < 4 hours | < 24 hours | Can be approximated |
| Configuration Data | < 1 min | < 5 min | < 15 min | Stored in git + database |
| File Uploads | < 5 min | < 15 min | < 1 hour | Multi-region sync |

## Incident Type Classification

### Production Operations Incidents

**P0 Criteria:**
- Complete API unavailability
- Total database cluster failure
- Complete authentication failure
- All application servers down

**P1 Criteria:**
- Major API endpoints failing (>25% errors)
- Database performance severe degradation
- Cache system complete failure
- Search engine down

**P2 Criteria:**
- Minor API endpoints failing
- Database minor performance issues
- Cache system partial degradation
- Search indexing lag

**P3 Criteria:**
- Minor API performance issues
- Database query optimization needs
- Cache tuning needs

---

### Business Continuity Incidents

**P0 Criteria:**
- Complete cloud region failure
- Primary database corruption without backup
- All backup systems failed

**P1 Criteria:**
- Single availability zone failure
- Database failover required
- Backup system partial failure

**P2 Criteria:**
- Single service/instance failure
- Backup restoration needed
- Data inconsistency detected

**P3 Criteria:**
- Minor backup issues
- Backup optimization needs

---

### Security Incidents

**P0 Criteria:**
- Confirmed data breach/exfiltration
- Active exploitation of critical vulnerability
- Ransomware/malware detected
- Unauthorized privileged access confirmed

**P1 Criteria:**
- Suspected unauthorized access
- Critical vulnerability discovered (CVSS > 9.0)
- DDoS attack causing service impact
- API key compromise suspected

**P2 Criteria:**
- Medium vulnerability discovered (CVSS 7.0-9.0)
- Failed brute force attempts
- Security alert requiring investigation
- Minor misconfiguration discovered

**P3 Criteria:**
- Low vulnerability discovered (CVSS < 7.0)
| Security best practice improvement
| Documentation updates
| Compliance gap identified

---

### Customer Support Incidents

**P0 Criteria:**
- Critical customer experiencing complete outage
- Payment processing failure for multiple customers
- Data loss confirmed for customer(s)

**P1 Criteria:**
- Multiple customers affected by service issue
| Single critical customer affected
| Significant service degradation
| Payment issues for individual customers

**P2 Criteria:**
| Single customer affected by non-critical issue
| Minor service degradation
| Customer data correction needed

**P3 Criteria:**
| Single customer UI issue
| Documentation clarification needed
| Feature request from customer

---

## Decision Tree for Incident Classification

```
Start
  │
  ├─ Is there confirmed data loss/exposure? ─YES──> P0
  │
  ├─ Is service 100% unavailable for >10% of customers? ─YES──> P0
  │
  ├─ Is there an active security exploit? ─YES──> P0
  │
  ├─ Is there critical feature unavailable for >50% customers? ─YES──> P1
  │
  ├─ Is there performance degradation affecting >50% customers? ─YES──> P1
  │
  ├─ Is there elevated error rate (>25%) on critical endpoints? ─YES──> P1
  │
  ├─ Is there non-critical feature unavailable for <50% customers? ─YES──> P2
  │
  ├─ Is there performance degradation affecting <50% customers? ─YES──> P2
  │
  ├─ Is there elevated error rate (10-25%) on secondary endpoints? ─YES──> P2
  │
  ├─ Is there minor UI/UX issue? ─YES──> P3
  │
  └─ Is this internal tooling/documentation issue? ─YES──> P3
```

## Severity Re-evaluation Triggers

Any incident can be upgraded or downgraded based on:

1. **Impact Expansion:** More customers or systems affected than initially assessed
2. **Impact Contraction:** Issue resolved faster or affecting fewer systems
3. **New Information:** Additional details about root cause or impact
4. **Resolution Progress:** Faster or slower than expected resolution timeline

**Re-evaluation Schedule:**
- P0: Re-evaluate every 15 minutes
- P1: Re-evaluate every 30 minutes
- P2: Re-evaluate every hour
- P3: Re-evaluate during daily standup

**Escalation Path for Upgrades:**
- Any engineer can request severity upgrade
- Team Lead approves P2 → P1 upgrades
- Engineering Lead approves P1 → P0 upgrades
- Document reason for upgrade in incident timeline

---

## Compliance and Reporting

### SLA Compliance Tracking

| Metric | P0 Target | P1 Target | P2 Target | P3 Target |
|--------|----------|----------|----------|----------|
| MTTD (Mean Time to Detect) | < 1 min | < 5 min | < 15 min | N/A |
| MTTR (Mean Time to Respond) | < 5 min | < 15 min | < 1 hour | < 24 hours |
| MTTResolution | < 1 hour | < 4 hours | < 24 hours | < 1 week |

### Reporting Requirements

**Real-time Dashboard:**
- Current open incidents by severity
- Active incidents approaching SLA breach
- On-call engineer contact information

**Daily Reports:**
- All P0 and P1 incidents from previous 24 hours
- Any P2 incidents approaching SLA breach

**Weekly Reports:**
- Incident summary by severity and type
- MTTD, MTTR, MTTResolution trends
- RTO/RPO compliance rates
- Top recurring issues

**Monthly Reports:**
- Executive summary of incidents
- Long-term trend analysis
- Process improvement recommendations
- Training effectiveness metrics

---

## Related Documents

- [Incident Response Procedures](./02-incident-response-procedures.md)
- [Escalation & On-Call Management](./03-escalation-oncall-management.md)
- [Runbooks](../runbooks/)
- [Post-Incident Review Process](./05-post-incident-review-process.md)
- [Business Continuity & Disaster Recovery](../dr/01-bc-dr-overview.md)
