# Backup & Recovery Policy

## 1. Backup Strategy
Parts Business Finder follows the 3-2-1 backup rule:
*   Maintain at least **3** copies of data.
*   Store backups on **2** different types of media.
*   Keep **1** copy off-site or in a separate cloud region.

## 2. Backup Frequency and Retention
*   **Database**: Hourly incremental, daily full. Retain for 30 days.
*   **Application Config**: Daily. Retain for 90 days.
*   **Logs**: Real-time streaming to a central log server. Retain for 1 year.

## 3. Recovery Procedures
*   Recovery Time Objective (RTO): Maximum 4 hours for critical systems.
*   Recovery Point Objective (RPO): Maximum 1 hour of data loss.
*   Documented procedures must exist for restoring databases and application state.

## 4. Testing Requirements
*   Backup restoration tests must be performed quarterly.
*   Results of the tests must be documented and any failures remediated immediately.

## 5. Disaster Recovery
In the event of a regional cloud failure, systems should be capable of being redeployed to a secondary region using infrastructure-as-code (IaC).

---
**Version**: 1.0  
**Effective Date**: 2024-01-28  
**Last Reviewed**: 2024-01-28
