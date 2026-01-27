# Change Impact Assessment Procedures

## Impact Analysis Checklist

### Pre-Assessment Preparation
- [ ] Review complete change request documentation
- [ ] Identify all affected systems and components
- [ ] Gather current system architecture diagrams
- [ ] Review recent incident history for affected systems
- [ ] Collect current performance metrics as baseline
- [ ] Identify all dependent services and integrations
- [ ] Review current monitoring and alerting configuration

### Affected Systems Identification

#### System Impact Categories
1. **Primary Systems**: Directly modified by the change
2. **Secondary Systems**: Depend on primary systems
3. **Tertiary Systems**: Indirect dependencies
4. **Monitoring Systems**: Alerting and observability
5. **Backup Systems**: Data protection and recovery

#### Identification Process
1. Review system architecture diagrams
2. Check service dependency maps
3. Review API contracts and integrations
4. Check database schema dependencies
5. Review infrastructure dependencies
6. Check monitoring and logging dependencies

### Dependencies Mapping

#### Dependency Types
- **Hard Dependencies**: Change cannot proceed without
- **Soft Dependencies**: Change can proceed but with limitations
- **Transitive Dependencies**: Indirect dependencies through other services
- **Temporal Dependencies**: Timing dependencies (order of changes)

#### Dependency Mapping Template

```markdown
# Dependency Map for [Change Request ID]

## Direct Dependencies
| System | Component | Version | Owner | Contact |
|--------|-----------|---------|-------|---------|

## Indirect Dependencies
| System | Component | Version | Owner | Contact |
|--------|-----------|---------|-------|---------|

## External Dependencies
| Service | API | Version | SLA | Contact |
|---------|-----|---------|-----|---------|

## Temporal Dependencies
| Dependency | Required Before/After | Time Window | Criticality |
|------------|----------------------|-------------|-------------|
```

### Customer Impact Assessment

#### Impact Dimensions
1. **Availability**: Potential downtime or degraded service
2. **Performance**: Response time degradation
3. **Functionality**: Feature availability or behavior changes
4. **Data**: Data integrity or consistency issues
5. **User Experience**: UI/UX changes or workflow disruptions

#### Customer Impact Matrix

| Impact Level | Description | Acceptability | Notification Required |
|--------------|-------------|---------------|-----------------------|
| None | No customer-visible impact | Acceptable | No |
| Minimal | Minor performance variation (<5%) | Acceptable | No |
| Moderate | Noticeable but non-critical impact (5-15%) | Conditional | Yes (post-change) |
| Significant | Major impact (15-30%) | Unacceptable | Yes (pre-change) |
| Severe | Critical impact (>30%) or outage | Unacceptable | Yes (immediate) |

#### Customer Notification Requirements
- **Pre-Change**: For significant/severe impact (minimum 48 hours notice)
- **During Change**: Real-time status updates for severe impact
- **Post-Change**: Summary for moderate/significant impact

### Performance Impact Estimation

#### Performance Metrics to Monitor
- Response time (P50, P90, P99)
- Throughput (requests/second)
- Error rate (%)
- CPU/Memory utilization
- Database query performance
- Network latency
- Cache hit ratio

#### Performance Impact Assessment Process
1. Establish current baseline metrics
2. Identify potential performance bottlenecks
3. Estimate impact based on change type:
   - Code changes: Code path analysis
   - Database changes: Query plan analysis
   - Infrastructure changes: Capacity planning
   - Configuration changes: Parameter impact analysis
4. Conduct load testing if significant impact expected
5. Document expected performance degradation
6. Define acceptable performance thresholds

### Security Impact Analysis

#### Security Impact Categories
1. **Authentication**: Changes to auth mechanisms
2. **Authorization**: Changes to access controls
3. **Data Protection**: Encryption or data handling changes
4. **Network Security**: Firewall, VPN, or network changes
5. **Vulnerability Exposure**: New attack surfaces
6. **Compliance**: Regulatory impact

#### Security Impact Assessment Checklist
- [ ] Review authentication flow changes
- [ ] Assess authorization matrix changes
- [ ] Evaluate data encryption requirements
- [ ] Check network security rule changes
- [ ] Identify new attack vectors
- [ ] Review compliance requirements (GDPR, HIPAA, SOC2)
- [ ] Assess audit logging requirements
- [ ] Review secret management changes
- [ ] Evaluate third-party dependency changes

### Compliance Impact Review

#### Compliance Domains
1. **Data Privacy**: GDPR, CCPA, HIPAA
2. **Financial**: SOX, PCI-DSS
3. **Security**: ISO 27001, NIST, CIS
4. **Industry-Specific**: Specific to business domain

#### Compliance Impact Assessment Process
1. Identify applicable compliance requirements
2. Review change against compliance controls
3. Assess data handling impact
4. Review audit trail requirements
5. Check access control changes
6. Document compliance justification
7. Obtain compliance officer sign-off if needed

### Business Continuity Impact Assessment

#### Business Continuity Dimensions
1. **RTO (Recovery Time Objective)**: Time to recover
2. **RPO (Recovery Point Objective)**: Data loss tolerance
3. **MTD (Maximum Tolerable Downtime)**: Maximum acceptable downtime
4. **Critical Business Processes**: Impact on key workflows
5. **Financial Impact**: Revenue or cost implications

#### Business Continuity Impact Matrix

| Impact Level | RTO | RPO | MTD | Financial Impact | Acceptability |
|--------------|-----|-----|-----|------------------|---------------|
| Low | <1h | <5min | <2h | <$10K | Acceptable |
| Medium | <4h | <15min | <8h | $10K-$100K | Conditional |
| High | <8h | <30min | <24h | $100K-$1M | Unacceptable |
| Critical | <24h | <1h | <48h | >$1M | Unacceptable |

### Impact Scoring Algorithm

#### Scoring Factors

| Factor | Weight | Low (1) | Medium (2) | High (3) | Critical (4) |
|--------|--------|----------|-------------|-----------|--------------|
| Systems Affected | 20% | 1 system | 2-5 systems | 6-10 systems | >10 systems |
| Customer Impact | 25% | None | Minimal | Moderate | Significant/Severe |
| Performance Impact | 15% | <5% | 5-15% | 15-30% | >30% |
| Security Impact | 20% | None | Low | Medium | High/Critical |
| Compliance Impact | 10% | None | Minor | Significant | Major |
| Business Continuity | 10% | Low | Medium | High | Critical |

#### Impact Score Calculation

```
Impact Score = 
  (Systems Affected Weight × Systems Affected Score) +
  (Customer Impact Weight × Customer Impact Score) +
  (Performance Impact Weight × Performance Impact Score) +
  (Security Impact Weight × Security Impact Score) +
  (Compliance Impact Weight × Compliance Impact Score) +
  (Business Continuity Weight × Business Continuity Score)
```

#### Impact Score to Risk Level Mapping

| Impact Score Range | Risk Level | Approval Required |
|-------------------|------------|-------------------|
| 1.0 - 1.9 | Low | Service Owner + QA |
| 2.0 - 2.9 | Medium | Service Owner + Tech Lead + QA |
| 3.0 - 3.4 | High | CAB Review |
| 3.5 - 4.0 | Critical | CAB + Executive |

### Automated Impact Report Generation

#### Report Structure

```markdown
# Change Impact Assessment Report

## Executive Summary
- Change Request ID: [CR-XXXX]
- Change Title: [Title]
- Impact Score: [X.XX]
- Risk Level: [Low/Medium/High/Critical]
- Recommended Action: [Approve/Approve with Conditions/Reject]

## Systems Impact
- Primary Systems: [List]
- Secondary Systems: [List]
- Total Systems Affected: [Number]

## Customer Impact
- Impact Level: [None/Minimal/Moderate/Significant/Severe]
- Notification Required: [Yes/No]
- Notification Timeline: [Pre/During/Post]

## Performance Impact
- Baseline Metrics: [Link to dashboard]
- Expected Degradation: [X%]
- Acceptable Threshold: [X%]
- Load Testing Results: [Link to report]

## Security Impact
- Security Risk Level: [None/Low/Medium/High/Critical]
- New Attack Vectors: [List]
- Compliance Impact: [None/Minor/Significant/Major]
- Mitigation Strategies: [List]

## Business Continuity
- RTO Impact: [X hours]
- RPO Impact: [X minutes]
- MTD Impact: [X hours]
- Financial Impact: [$XXX]
- Critical Processes Affected: [List]

## Dependencies
- Hard Dependencies: [List]
- Soft Dependencies: [List]
- Temporal Dependencies: [List]
- Conflict Detection: [Conflicts/No Conflicts]

## Recommendations
- Approval Path: [Standard/CAB/Executive]
- Additional Testing Required: [Yes/No - specify]
- Monitoring Enhancements: [Yes/No - specify]
- Rollback Plan Adequacy: [Adequate/Needs Improvement]
- Deployment Window: [Recommended time]

## Sign-off
- Impact Assessment Lead: [Name, Date]
- Technical Reviewer: [Name, Date]
- Security Reviewer: [Name, Date]
- Compliance Officer: [Name, Date]
```

### Change Compatibility Checker

#### Compatibility Check Process
1. Review system version requirements
2. Check dependency version compatibility
3. Review API contract compatibility
4. Check database schema compatibility
5. Review infrastructure requirements
6. Check monitoring and logging compatibility
7. Review security control compatibility

#### Compatibility Check Template

```markdown
# Change Compatibility Check

## System Requirements
| System | Current Version | Required Version | Compatible |
|--------|-----------------|------------------|------------|

## Dependency Compatibility
| Dependency | Current | Required | Compatible | Notes |
|------------|---------|----------|------------|-------|

## API Compatibility
| API | Current Version | New Version | Breaking Changes | Migration Path |
|-----|-----------------|-------------|------------------|---------------|

## Database Compatibility
| Database | Current Schema | New Schema | Migration Required | Downtime Required |
|----------|---------------|------------|-------------------|------------------|

## Infrastructure Compatibility
| Component | Current | Required | Compatible | Scaling Impact |
|-----------|---------|----------|------------|----------------|

## Security Compatibility
| Control | Current | Required | Compatible | Mitigation |
|---------|---------|----------|------------|------------|

## Overall Compatibility
- **Status**: [Compatible/Compatible with Mitigation/Incompatible]
- **Mitigation Strategies**: [List]
- **Risk Acceptance Required**: [Yes/No]
```
