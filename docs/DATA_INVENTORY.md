# Data Inventory

This document provides a comprehensive inventory of all data fields collected, processed, and stored by the 2026 Parts Business Finder application.

## User Account Data

### Registration Fields

| Field Name | PII Category | Sensitivity | Encryption | Retention | Purpose | Legal Basis |
|------------|--------------|-------------|-----------|-----------|---------|-------------|
| email | EMAIL | High | Required | 2555 days | Account creation, communication, fraud prevention | Consent |
| phone | PHONE | High | Required | 2555 days | Account recovery, customer support | Consent |
| password_hash | N/A | High | Required | 2555 days | Authentication | Contract |
| first_name | FULL_NAME | Medium | Required | 2555 days | Personalization, communication | Consent |
| last_name | FULL_NAME | Medium | Required | 2555 days | Personalization, communication | Consent |

### Business Profile Fields

| Field Name | PII Category | Sensitivity | Encryption | Retention | Purpose | Legal Basis |
|------------|--------------|-------------|-----------|-----------|---------|-------------|
| business_name | N/A | Low | Optional | 2555 days | Business identification | Contract |
| business_tax_id | TAX_ID | High | Required | 3650 days | Business verification, tax reporting | Legal Obligation |
| business_address | HOME_ADDRESS | Medium | Required | 2555 days | Business location, service delivery | Contract |
| business_phone | PHONE | Medium | Required | 2555 days | Customer contact | Contract |
| business_email | EMAIL | Medium | Required | 2555 days | Business communication | Contract |

## Search and Usage Data

### Search History

| Field Name | PII Category | Sensitivity | Encryption | Retention | Purpose | Legal Basis |
|------------|--------------|-------------|-----------|-----------|---------|-------------|
| search_query | N/A | Low | Optional | 365 days | Search improvement, personalization | Legitimate Interest |
| search_timestamp | N/A | Low | Optional | 365 days | Analytics, usage patterns | Legitimate Interest |
| search_results | N/A | Low | Optional | 365 days | Search quality improvement | Legitimate Interest |

### Saved Searches

| Field Name | PII Category | Sensitivity | Encryption | Retention | Purpose | Legal Basis |
|------------|--------------|-------------|-----------|-----------|---------|-------------|
| saved_search_name | N/A | Low | Optional | 2555 days | User convenience | Consent |
| saved_search_query | N/A | Low | Optional | 2555 days | User convenience | Consent |
| saved_search_created | N/A | Low | Optional | 2555 days | User convenience | Consent |

## Technical Data

### Device Information

| Field Name | PII Category | Sensitivity | Encryption | Retention | Purpose | Legal Basis |
|------------|--------------|-------------|-----------|-----------|---------|-------------|
| ip_address | IP_ADDRESS | Medium | Required | 30 days | Security, fraud prevention | Legitimate Interest |
| user_agent | N/A | Low | Optional | 30 days | Analytics, device compatibility | Legitimate Interest |
| device_id | DEVICE_ID | Medium | Required | 365 days | Security, fraud prevention | Legitimate Interest |

### Session Data

| Field Name | PII Category | Sensitivity | Encryption | Retention | Purpose | Legal Basis |
|------------|--------------|-------------|-----------|-----------|---------|-------------|
| session_token | N/A | High | Required | 30 days | Authentication | Contract |
| session_expiry | N/A | Low | Optional | 30 days | Session management | Contract |
| last_activity | N/A | Low | Optional | 30 days | Session management | Contract |

## Communication Data

### Messages

| Field Name | PII Category | Sensitivity | Encryption | Retention | Purpose | Legal Basis |
|------------|--------------|-------------|-----------|-----------|---------|-------------|
| message_subject | N/A | Low | Required | 2555 days | Communication | Contract |
| message_content | N/A | Medium | Required | 2555 days | Communication | Contract |
| message_timestamp | N/A | Low | Optional | 2555 days | Communication history | Contract |
| sender_id | N/A | Low | Optional | 2555 days | Message tracking | Contract |
| recipient_id | N/A | Low | Optional | 2555 days | Message tracking | Contract |

## Payment Data

### Payment Information

| Field Name | PII Category | Sensitivity | Encryption | Retention | Purpose | Legal Basis |
|------------|--------------|-------------|-----------|-----------|---------|-------------|
| payment_method_token | PAYMENT_METHOD | High | Required | Until deleted | Payment processing | Contract |
| billing_address | HOME_ADDRESS | Medium | Required | Until deleted | Payment processing | Contract |
| payment_status | N/A | Low | Optional | 7 years | Accounting, tax compliance | Legal Obligation |

## Data Processing Activities

### User Registration

- **Purpose**: Create and manage user accounts
- **Legal Basis**: Contract (necessary for service delivery)
- **Data Categories**: EMAIL, PHONE, FULL_NAME, IP_ADDRESS
- **Recipients**: Internal systems, email service provider
- **Retention**: Until account deletion + 7 years

### Business Profile Management

- **Purpose**: Manage business profiles and listings
- **Legal Basis**: Contract (necessary for service delivery)
- **Data Categories**: BUSINESS_NAME, TAX_ID, HOME_ADDRESS, PHONE, EMAIL
- **Recipients**: Internal systems, payment processor
- **Retention**: Until account deletion + 7 years

### Search Functionality

- **Purpose**: Provide search functionality for parts and businesses
- **Legal Basis**: Legitimate Interest (service improvement)
- **Data Categories**: SEARCH_HISTORY, IP_ADDRESS
- **Recipients**: Internal systems only
- **Retention**: 365 days

### Analytics and Improvement

- **Purpose**: Improve service quality and user experience
- **Legal Basis**: Consent (for analytics) or Legitimate Interest (for essential analytics)
- **Data Categories**: BROWSING_HISTORY, SEARCH_HISTORY, IP_ADDRESS, DEVICE_ID
- **Recipients**: Internal systems, analytics provider (with consent)
- **Retention**: 365 days

### Marketing and Communication

- **Purpose**: Send marketing communications and newsletters
- **Legal Basis**: Consent
- **Data Categories**: EMAIL, FULL_NAME, COMMUNICATIONS
- **Recipients**: Internal systems, email service provider
- **Retention**: Until consent withdrawn

## Data Flow Diagram

```
User Browser → CloudFront (CDN) → Application Load Balancer → 
  → Application Servers → Database (Primary Storage)
                     → Redis (Caching)
                     → S3 (File Storage)
                     → SES (Email Service)
                     → Analytics Service (with consent)
```

## Data Retention Policies

### Standard Retention Periods

- **User Account Data**: Until account deletion + 7 years (for legal compliance)
- **Business Data**: Until account deletion + 7 years (for legal compliance)
- **Search History**: 365 days
- **Analytics Data**: 365 days
- **Session Data**: 30 days
- **Security Logs**: 90 days
- **Backup Data**: 30 days (rotated)

### Legal Hold Exceptions

Data may be retained beyond standard periods for:
- Ongoing legal disputes
- Regulatory investigations
- Tax compliance (7 years minimum)
- Fraud prevention investigations

## Data Protection Measures

### Encryption

- **At Rest**: AES-256 encryption for all sensitive data
- **In Transit**: TLS 1.2+ for all communications
- **Database**: Encrypted database storage
- **Backups**: Encrypted backup storage

### Access Controls

- **Role-Based Access**: Different access levels based on job function
- **Least Privilege**: Users have minimum necessary access
- **Multi-Factor Authentication**: Required for administrative access
- **Audit Logging**: All access to sensitive data is logged

### Data Minimization

- Only collect necessary data
- Regular data purging
- Anonymization where possible
- Pseudonymization for analytics

## Third-Party Data Processors

See `/lib/compliance/processor-registry.ts` for complete list of registered processors and their compliance status.

## Data Subject Rights Procedures

### Right to Access

1. User submits access request via privacy dashboard
2. Identity verification (email confirmation)
3. Data compilation (all personal data)
4. Secure delivery (encrypted download)
5. Audit logging

### Right to Rectification

1. User requests correction via account settings
2. Identity verification
3. Data update in all systems
4. Notification to third parties if applicable
5. Audit logging

### Right to Erasure

1. User submits deletion request
2. 30-day grace period
3. Data deletion from all systems
4. Anonymization of required records
5. Notification to third parties
6. Audit logging

### Right to Data Portability

1. User requests data export
2. Identity verification
3. Data compilation in portable format
4. Secure delivery
5. Audit logging

## Monitoring and Review

- **Quarterly Data Inventory Review**: Ensure inventory is up-to-date
- **Monthly Compliance Audit**: Verify all compliance measures
- **Annual Privacy Training**: For all staff handling personal data
- **Continuous Monitoring**: Automated compliance checks

## Change Log

| Date | Change Description | Responsible |
|------|-------------------|-------------|
| 2024-01-15 | Initial data inventory created | Privacy Team |
| 2024-01-20 | Added payment data section | Finance Team |
| 2024-01-25 | Updated retention policies | Legal Team |