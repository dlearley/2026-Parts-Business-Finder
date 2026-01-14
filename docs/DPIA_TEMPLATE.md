# Data Protection Impact Assessment (DPIA) Template

**Assessment Date**: [Date]
**Assessment Lead**: [Name]
**Project Name**: [Project Name]
**Version**: [Version]

## 1. Overview

### 1.1 Description of Processing

**Project Description**:
[Provide a detailed description of the project, including its purpose, scope, and expected outcomes.]

**Processing Activities**:
[List all data processing activities involved in the project.]

**Data Flow**:
[Describe how data will flow through the system, including sources, processing steps, and destinations.]

### 1.2 Necessity and Proportionality

**Business Need**:
[Explain the business need that this processing addresses.]

**Alternative Approaches Considered**:
[List any alternative approaches that were considered and explain why the chosen approach was selected.]

**Proportionality Assessment**:
[Assess whether the processing is proportionate to the business need and whether less privacy-intrusive methods could achieve the same result.]

## 2. Data Processing Details

### 2.1 What Data is Collected?

| Data Type | PII Category | Sensitivity | Source | Volume |
|-----------|--------------|-------------|--------|--------|
| [Data Type] | [Category] | [High/Medium/Low] | [Source] | [Volume] |
| [Example: Email addresses] | EMAIL | High | User registration | High |
| [Example: Search history] | SEARCH_HISTORY | Medium | User activity | High |

### 2.2 From Where Does Data Come?

**Internal Sources**:
- [List internal data sources]
- User registration forms
- Business profile creation
- Search activity

**External Sources**:
- [List external data sources]
- Third-party APIs
- Public databases
- Data enrichment services

### 2.3 How is Data Used?

**Primary Uses**:
- [List primary uses of the data]
- Account management
- Search functionality
- Business listings

**Secondary Uses**:
- [List any secondary uses]
- Analytics and improvement
- Personalization
- Marketing (with consent)

### 2.4 Who Has Access?

**Internal Access**:
- [List internal teams with access]
- Development team
- Customer support
- Analytics team

**External Access**:
- [List external parties with access]
- Cloud hosting provider
- Payment processor
- Email service provider

### 2.5 Retention Period

**Standard Retention**:
- [Specify standard retention period]
- User data: Until account deletion + 7 years
- Search history: 365 days
- Analytics data: 365 days

**Retention Justification**:
[Explain why the chosen retention period is appropriate and necessary.]

## 3. Risk Assessment

### 3.1 Privacy Risks

| Risk | Likelihood | Impact | Risk Level |
|------|------------|--------|------------|
| [Risk description] | [High/Medium/Low] | [High/Medium/Low] | [High/Medium/Low] |
| Unauthorized access to personal data | Medium | High | High |
| Data breach during transmission | Low | High | Medium |
| Inappropriate data sharing | Medium | Medium | Medium |
| Non-compliance with retention policies | High | Medium | High |

### 3.2 Data Security Risks

| Risk | Likelihood | Impact | Risk Level |
|------|------------|--------|------------|
| [Security risk description] | [High/Medium/Low] | [High/Medium/Low] | [High/Medium/Low] |
| Database vulnerability exploitation | Low | High | Medium |
| Insider threat | Medium | High | High |
| Denial of service attacks | Medium | Medium | Medium |
| Phishing attacks | High | Medium | High |

### 3.3 Unauthorized Access Risks

| Risk | Likelihood | Impact | Risk Level |
|------|------------|--------|------------|
| [Unauthorized access risk] | [High/Medium/Low] | [High/Medium/Low] | [High/Medium/Low] |
| Unauthorized API access | Medium | High | High |
| Privilege escalation | Low | High | Medium |
| Session hijacking | Medium | High | High |
| Credential stuffing | High | Medium | High |

### 3.4 Data Loss Risks

| Risk | Likelihood | Impact | Risk Level |
|------|------------|--------|------------|
| [Data loss risk] | [High/Medium/Low] | [High/Medium/Low] | [High/Medium/Low] |
| Accidental deletion | Medium | High | High |
| Backup failure | Low | High | Medium |
| Data corruption | Medium | High | High |
| Hardware failure | Medium | Medium | Medium |

### 3.5 Discrimination Risks

| Risk | Likelihood | Impact | Risk Level |
|------|------------|--------|------------|
| [Discrimination risk] | [High/Medium/Low] | [High/Medium/Low] | [High/Medium/Low] |
| Algorithmic bias in search results | Low | High | Medium |
| Unequal access to features | Medium | Medium | Medium |
| Profiling based on sensitive data | Low | High | Medium |

## 4. Risk Mitigation

### 4.1 Technical Measures

| Risk | Mitigation Measure | Responsible | Timeline | Status |
|------|-------------------|-------------|----------|--------|
| [Risk] | [Mitigation] | [Team] | [Timeline] | [Status] |
| Unauthorized access | Implement role-based access control | Security Team | Q1 2024 | Completed |
| Data breach | Encrypt all data at rest and in transit | Engineering Team | Q1 2024 | Completed |
| Inappropriate sharing | Implement data access logging | Compliance Team | Q2 2024 | In Progress |

### 4.2 Organizational Measures

| Risk | Mitigation Measure | Responsible | Timeline | Status |
|------|-------------------|-------------|----------|--------|
| [Risk] | [Mitigation] | [Team] | [Timeline] | [Status] |
| Non-compliance | Regular compliance training | HR Team | Ongoing | Ongoing |
| Policy violations | Implement audit procedures | Compliance Team | Q1 2024 | Completed |
| Lack of awareness | Privacy awareness campaigns | Marketing Team | Quarterly | Ongoing |

### 4.3 Process Improvements

| Risk | Mitigation Measure | Responsible | Timeline | Status |
|------|-------------------|-------------|----------|--------|
| [Risk] | [Mitigation] | [Team] | [Timeline] | [Status] |
| Data retention | Automate data purging | Engineering Team | Q2 2024 | Planned |
| Consent management | Implement granular consent system | Product Team | Q1 2024 | Completed |
| Incident response | Develop response playbook | Security Team | Q1 2024 | Completed |

## 5. Consultation

### 5.1 Privacy Team Input

**Feedback Received**:
[Summarize input from privacy team, including any concerns or recommendations.]

**Actions Taken**:
[Describe actions taken in response to privacy team input.]

### 5.2 Security Team Input

**Feedback Received**:
[Summarize input from security team, including any concerns or recommendations.]

**Actions Taken**:
[Describe actions taken in response to security team input.]

### 5.3 Legal Team Input

**Feedback Received**:
[Summarize input from legal team, including any concerns or recommendations.]

**Actions Taken**:
[Describe actions taken in response to legal team input.]

### 5.4 Other Stakeholders

**Stakeholders Consulted**:
[List other stakeholders consulted and their input.]

**Feedback Summary**:
[Summarize feedback from other stakeholders.]

## 6. Conclusion

### 6.1 Risk Level Assessment

**Overall Risk Level**: [High/Medium/Low]

**Justification**:
[Explain the rationale for the overall risk level assessment.]

### 6.2 Residual Risks

**Identified Residual Risks**:
[List any residual risks that remain after mitigation measures.]

**Acceptance Rationale**:
[Explain why any residual risks are acceptable or how they will be managed.]

### 6.3 Recommendation

**Recommendation**: [Approve/Modify/Reject]

**Rationale**:
[Provide detailed rationale for the recommendation, including any conditions or requirements.]

**Next Steps**:
[List specific next steps and timeline for implementation.]

## 7. Approval

**Assessment Lead**:
Name: [Name]
Signature: _________________________
Date: [Date]

**Privacy Officer**:
Name: [Name]
Signature: _________________________
Date: [Date]

**Security Officer**:
Name: [Name]
Signature: _________________________
Date: [Date]

**Legal Counsel**:
Name: [Name]
Signature: _________________________
Date: [Date]

**Executive Sponsor**:
Name: [Name]
Signature: _________________________
Date: [Date]

## 8. Review and Update

**Review Schedule**:
- Initial assessment: [Date]
- Quarterly reviews: [Dates]
- Annual comprehensive review: [Date]

**Update History**:
| Date | Version | Changes | Approved By |
|------|---------|---------|-------------|
| [Date] | [Version] | [Changes] | [Name] |

## 9. Appendices

### Appendix A: Data Flow Diagram

[Include or reference a data flow diagram showing how personal data moves through the system.]

### Appendix B: Technical Specifications

[Include technical specifications of security measures, encryption standards, etc.]

### Appendix C: Legal Basis Analysis

[Include analysis of legal basis for each processing activity.]

### Appendix D: DPIA Checklist

- [ ] Processing is likely to result in high risk to individuals
- [ ] Systematic and extensive evaluation of personal aspects
- [ ] Processing on a large scale of special categories of data
- [ ] Systematic monitoring of publicly accessible areas
- [ ] Other high-risk processing activities

## 10. References

**Legal References**:
- GDPR Articles 35-36 (DPIA requirements)
- CCPA Section 1798.185 (Risk assessments)
- ISO/IEC 29134 (Privacy impact assessment guidelines)

**Internal References**:
- Privacy Policy
- Data Protection Policy
- Information Security Policy
- Incident Response Plan

**External References**:
- ICO DPIA guidance
- CNIL PIA methodology
- NIST Privacy Framework
