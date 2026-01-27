# Change Management System - Example Usage

## Overview

This guide provides practical examples of how to use the Change Management System for various scenarios.

## Table of Contents

1. [Creating a Standard Change Request](#creating-a-standard-change-request)
2. [Creating an Emergency Change Request](#creating-an-emergency-change-request)
3. [Approval Workflow Examples](#approval-workflow-examples)
4. [Scheduling and Deployment](#scheduling-and-deployment)
5. [Rollback Procedures](#rollback-procedures)
6. [Impact Assessment Examples](#impact-assessment-examples)
7. [Integration Examples](#integration-examples)
8. [Reporting and Analytics](#reporting-and-analytics)

## Creating a Standard Change Request

### Example: Database Schema Migration

**Scenario**: You need to add a new column to the users table to support a new feature.

**Request**:

```bash
curl -X POST "http://localhost:8000/api/changes" \
  -H "Content-Type: application/json" \
  -d '{
    "title": "Add email_verification_flag to users table",
    "description": "Add a boolean column to track email verification status for new user onboarding feature",
    "change_type": "DATABASE",
    "change_category": "STANDARD",
    "risk_level": "LOW",
    "priority_level": "P2",
    "target_deployment_date": "2024-02-15T14:00:00Z",
    "estimated_duration_minutes": 10,
    "rollback_duration_minutes": 5,
    "business_justification": "Required for new user onboarding feature to track email verification status",
    "implementation_notes": "Migration script adds column with default value false. No data migration needed.",
    "testing_strategy": "Test in staging with sample data. Verify application handles new column correctly.",
    "validation_criteria": "All CRUD operations work correctly. No performance degradation.",
    "monitoring_plan": "Monitor database query performance and error rates for 24 hours post-deployment.",
    "impact_assessment_score": 1.8,
    "affected_systems": [
      {
        "system_name": "users-database",
        "system_type": "postgresql",
        "component": "users table",
        "impact_description": "New column added",
        "owner_team": "database-team",
        "owner_email": "dba@example.com",
        "criticality_level": "MEDIUM"
      },
      {
        "system_name": "user-service",
        "system_type": "microservice",
        "component": "user repository",
        "impact_description": "Code update to use new column",
        "owner_team": "user-team",
        "owner_email": "user-team@example.com",
        "criticality_level": "LOW"
      }
    ],
    "dependencies": [
      {
        "dependency_type": "HARD",
        "dependent_on": "user-service v1.2.0",
        "version_requirement": ">=1.2.0",
        "criticality_level": "HIGH",
        "notes": "User service must be updated to handle new column"
      }
    ],
    "deployment_steps": [
      {
        "step_number": 1,
        "description": "Apply database migration to staging",
        "command": "kubectl exec -n staging postgres-0 -- psql -U postgres -d users -f /migrations/20240215_add_email_verification.sql",
        "expected_duration_minutes": 2
      },
      {
        "step_number": 2,
        "description": "Deploy updated user-service to staging",
        "command": "kubectl apply -f kubernetes/staging/user-service-v1.2.0.yaml",
        "expected_duration_minutes": 3
      },
      {
        "step_number": 3,
        "description": "Run integration tests",
        "script_path": "tests/integration/test_user_service.py",
        "expected_duration_minutes": 5
      },
      {
        "step_number": 4,
        "description": "Apply database migration to production",
        "command": "kubectl exec -n production postgres-0 -- psql -U postgres -d users -f /migrations/20240215_add_email_verification.sql",
        "expected_duration_minutes": 2
      },
      {
        "step_number": 5,
        "description": "Deploy updated user-service to production",
        "command": "kubectl apply -f kubernetes/production/user-service-v1.2.0.yaml",
        "expected_duration_minutes": 3
      }
    ],
    "rollback_steps": [
      {
        "step_number": 1,
        "description": "Rollback user-service deployment",
        "command": "kubectl rollout undo deployment/user-service -n production",
        "expected_duration_minutes": 2
      },
      {
        "step_number": 2,
        "description": "Revert database migration",
        "command": "kubectl exec -n production postgres-0 -- psql -U postgres -d users -f /migrations/20240215_add_email_verification_rollback.sql",
        "expected_duration_minutes": 2
      },
      {
        "step_number": 3,
        "description": "Notify team of rollback",
        "command": "echo 'Rollback completed' | mail -s 'User Service Rollback' team@example.com",
        "expected_duration_minutes": 1
      }
    ]
  }'
```

**Response**:

```json
{
  "id": "123e4567-e89b-12d3-a456-426614174000",
  "change_id": "CR-20240215-0001",
  "title": "Add email_verification_flag to users table",
  "description": "Add a boolean column to track email verification status...",
  "requester_id": "789e4567-e89b-12d3-a456-426614174000",
  "requester_name": "John Doe",
  "requester_email": "john.doe@example.com",
  "change_type": "DATABASE",
  "change_category": "STANDARD",
  "risk_level": "LOW",
  "priority_level": "P2",
  "status": "DRAFT",
  "target_deployment_date": "2024-02-15T14:00:00Z",
  "estimated_duration_minutes": 10,
  "rollback_duration_minutes": 5,
  "business_justification": "Required for new user onboarding feature...",
  "created_at": "2024-02-01T10:00:00Z",
  "updated_at": "2024-02-01T10:00:00Z"
}
```

## Creating an Emergency Change Request

### Example: Critical Security Patch

**Scenario**: A critical security vulnerability (CVE-2023-99999) has been discovered in your authentication library with active exploits in the wild.

**Request**:

```bash
curl -X POST "http://localhost:8000/api/changes" \
  -H "Content-Type: application/json" \
  -d '{
    "title": "EMERGENCY: Patch CVE-2023-99999 SQL Injection Vulnerability",
    "description": "Critical security patch for authentication library. Active exploits detected. All systems using auth-library v1.x are vulnerable to SQL injection attacks.",
    "change_type": "SECURITY",
    "change_category": "EMERGENCY",
    "risk_level": "CRITICAL",
    "priority_level": "P0",
    "estimated_duration_minutes": 30,
    "rollback_duration_minutes": 10,
    "business_justification": "Active exploits in the wild. Immediate patch required to prevent data breach.",
    "implementation_notes": "Patch provides input validation fix. Requires immediate deployment to all environments.",
    "testing_strategy": "Basic functionality testing only due to emergency nature. Full testing to follow post-deployment.",
    "validation_criteria": "No SQL injection vulnerabilities detected. Authentication flows work correctly.",
    "monitoring_plan": "Monitor for SQL injection attempts and authentication failures. Alert on any suspicious activity.",
    "impact_assessment_score": 3.9,
    "affected_systems": [
      {
        "system_name": "auth-service",
        "system_type": "microservice",
        "component": "authentication",
        "impact_description": "Library upgrade with security patch",
        "owner_team": "security-team",
        "owner_email": "security@example.com",
        "criticality_level": "CRITICAL"
      },
      {
        "system_name": "api-gateway",
        "system_type": "microservice",
        "component": "authentication middleware",
        "impact_description": "Dependency update",
        "owner_team": "api-team",
        "owner_email": "api-team@example.com",
        "criticality_level": "HIGH"
      },
      {
        "system_name": "admin-portal",
        "system_type": "web application",
        "component": "login functionality",
        "impact_description": "Dependency update",
        "owner_team": "portal-team",
        "owner_email": "portal-team@example.com",
        "criticality_level": "HIGH"
      }
    ],
    "dependencies": [
      {
        "dependency_type": "HARD",
        "dependent_on": "auth-library v2.0.1",
        "version_requirement": "==2.0.1",
        "criticality_level": "CRITICAL",
        "notes": "Specific version required for security fix"
      }
    ],
    "deployment_steps": [
      {
        "step_number": 1,
        "description": "Notify all teams of emergency deployment",
        "command": "echo 'EMERGENCY DEPLOYMENT: Auth Library Security Patch' | mail -s 'URGENT: Security Patch Deployment' all-teams@example.com",
        "expected_duration_minutes": 2
      },
      {
        "step_number": 2,
        "description": "Deploy patched auth-library to all environments",
        "command": "ansible-playbook -i inventory/production.yml playbooks/deploy_auth_library.yml --extra-vars "version=2.0.1"",
        "expected_duration_minutes": 15
      },
      {
        "step_number": 3,
        "description": "Restart all dependent services",
        "command": "kubectl rollout restart deployment -n production --all",
        "expected_duration_minutes": 5
      },
      {
        "step_number": 4,
        "description": "Verify security patch is active",
        "script_path": "tests/security/verify_cve_2023_99999_patch.py",
        "expected_duration_minutes": 5
      },
      {
        "step_number": 5,
        "description": "Notify security team of completion",
        "command": "echo 'Security patch deployed successfully' | mail -s 'Security Patch Complete' security@example.com",
        "expected_duration_minutes": 1
      }
    ],
    "rollback_steps": [
      {
        "step_number": 1,
        "description": "Revert to previous auth-library version",
        "command": "ansible-playbook -i inventory/production.yml playbooks/deploy_auth_library.yml --extra-vars "version=1.5.2"",
        "expected_duration_minutes": 10
      },
      {
        "step_number": 2,
        "description": "Restart all dependent services",
        "command": "kubectl rollout restart deployment -n production --all",
        "expected_duration_minutes": 5
      },
      {
        "step_number": 3,
        "description": "Activate emergency response protocol",
        "command": "echo 'Rollback completed - activating emergency protocol' | mail -s 'EMERGENCY: Patch Rollback' security@example.com",
        "expected_duration_minutes": 1
      }
    ]
  }'
```

**Response**:

```json
{
  "id": "123e4567-e89b-12d3-a456-426614174000",
  "change_id": "CR-20240215-0002",
  "title": "EMERGENCY: Patch CVE-2023-99999 SQL Injection Vulnerability",
  "change_type": "SECURITY",
  "change_category": "EMERGENCY",
  "risk_level": "CRITICAL",
  "priority_level": "P0",
  "status": "DRAFT",
  "created_at": "2024-02-15T09:30:00Z"
}
```

## Approval Workflow Examples

### Standard Approval Flow

```mermaid
graph TD
    A[Draft] -->|Submit| B[Submitted]
    B -->|Service Owner Approve| C[Under Review]
    C -->|Tech Lead Approve| D[Under Review]
    D -->|QA Lead Approve| E[Approved]
```

**Example Commands**:

```bash
# Submit for review
curl -X POST "http://localhost:8000/api/changes/CR-20240215-0001/submit"

# Approve as Service Owner
curl -X POST "http://localhost:8000/api/changes/CR-20240215-0001/approve" \
  -H "Content-Type: application/json" \
  -d '{"comments": "Business justification approved"}'

# Approve as Tech Lead
curl -X POST "http://localhost:8000/api/changes/CR-20240215-0001/approve" \
  -H "Content-Type: application/json" \
  -d '{"comments": "Technical implementation approved"}'

# Approve as QA Lead
curl -X POST "http://localhost:8000/api/changes/CR-20240215-0001/approve" \
  -H "Content-Type: application/json" \
  -d '{"comments": "Testing strategy approved"}'
```

### Emergency Approval Flow

```mermaid
graph TD
    A[Draft] -->|Submit| B[Submitted]
    B -->|Emergency CAB Review| C[Approved]
```

**Example Commands**:

```bash
# Submit emergency change
curl -X POST "http://localhost:8000/api/changes/CR-20240215-0002/submit"

# Emergency CAB approval (multiple approvers in one call)
curl -X POST "http://localhost:8000/api/changes/CR-20240215-0002/approve" \
  -H "Content-Type: application/json" \
  -d '{"comments": "Emergency CAB approval - immediate deployment required"}'
```

## Scheduling and Deployment

### Scheduling a Change

```bash
# Schedule the change for deployment
curl -X POST "http://localhost:8000/api/changes/CR-20240215-0001/schedule" \
  -H "Content-Type: application/json" \
  -d '{
    "scheduled_window_start": "2024-02-15T14:00:00Z",
    "scheduled_window_end": "2024-02-15T16:00:00Z",
    "notes": "Scheduled during maintenance window"
  }'
```

**Response**:

```json
{
  "message": "Change request scheduled successfully",
  "status": "SCHEDULED"
}
```

### Deploying a Change

```bash
# Deploy the change
curl -X POST "http://localhost:8000/api/changes/CR-20240215-0001/deploy" \
  -H "Content-Type: application/json" \
  -d '{
    "deployed_by_id": "789e4567-e89b-12d3-a456-426614174000",
    "deployed_by_name": "Deployment Bot",
    "notes": "Automated deployment via CI/CD pipeline"
  }'
```

**Response**:

```json
{
  "message": "Change request deployment initiated",
  "status": "IN_PROGRESS"
}
```

### Checking Deployment Status

```bash
# Get change details to check status
curl -X GET "http://localhost:8000/api/changes/CR-20240215-0001"
```

**Response**:

```json
{
  "change_id": "CR-20240215-0001",
  "title": "Add email_verification_flag to users table",
  "status": "DEPLOYED",
  "actual_deployment_date": "2024-02-15T14:15:00Z",
  "actual_duration_minutes": 12,
  "post_deployment_notes": "Deployment completed successfully. All tests passed."
}
```

## Rollback Procedures

### Initiating a Rollback

```bash
# Initiate rollback
curl -X POST "http://localhost:8000/api/changes/CR-20240215-0001/rollback" \
  -H "Content-Type: application/json" \
  -d '{
    "initiated_by_id": "789e4567-e89b-12d3-a456-426614174000",
    "initiated_by_name": "Monitoring System",
    "reason": "High error rate detected in production (25% failure rate)",
    "notes": "Automated rollback triggered by monitoring alert"
  }'
```

**Response**:

```json
{
  "message": "Rollback initiated successfully",
  "status": "ROLLBACK_INITIATED"
}
```

### Monitoring Rollback

```bash
# Check rollback status
curl -X GET "http://localhost:8000/api/changes/CR-20240215-0001"
```

**Response**:

```json
{
  "change_id": "CR-20240215-0001",
  "title": "Add email_verification_flag to users table",
  "status": "ROLLED_BACK",
  "rolled_back_reason": "High error rate detected in production (25% failure rate)",
  "post_deployment_notes": "Rollback completed successfully at 2024-02-15T15:30:00Z"
}
```

## Impact Assessment Examples

### Low Impact Assessment

```json
{
  "impact_score": 1.2,
  "risk_level": "LOW",
  "systems_impact": {
    "primary": ["user-service"],
    "secondary": [],
    "total": 1
  },
  "customer_impact": {
    "level": "NONE",
    "notification_required": false
  },
  "performance_impact": {
    "expected_degradation": "<1%",
    "acceptable_threshold": "5%"
  },
  "security_impact": {
    "level": "NONE",
    "new_attack_vectors": []
  },
  "business_continuity": {
    "rto_impact": "0 hours",
    "rpo_impact": "0 minutes",
    "financial_impact": "$0"
  },
  "recommendations": {
    "approval_path": "Service Owner + QA",
    "additional_testing": "None required",
    "monitoring_enhancements": "None required",
    "rollback_plan_adequacy": "Adequate",
    "deployment_window": "Any time"
  }
}
```

### High Impact Assessment

```json
{
  "impact_score": 3.2,
  "risk_level": "HIGH",
  "systems_impact": {
    "primary": ["auth-service", "api-gateway", "user-service"],
    "secondary": ["notification-service", "audit-service"],
    "tertiary": ["analytics-service"],
    "total": 6
  },
  "customer_impact": {
    "level": "SIGNIFICANT",
    "notification_required": true,
    "notification_timeline": "Pre-change (48 hours notice)"
  },
  "performance_impact": {
    "expected_degradation": "10-15%",
    "acceptable_threshold": "15%",
    "load_testing_results": "https://load-test.example.com/report-1234"
  },
  "security_impact": {
    "level": "MEDIUM",
    "new_attack_vectors": [
      "Potential timing attack on new authentication flow",
      "Increased attack surface from additional API endpoints"
    ],
    "mitigation_strategies": [
      "Implement rate limiting on new endpoints",
      "Add additional logging for security monitoring"
    ]
  },
  "business_continuity": {
    "rto_impact": "2 hours",
    "rpo_impact": "15 minutes",
    "mtd_impact": "4 hours",
    "financial_impact": "$50,000 - $100,000",
    "critical_processes_affected": [
      "User authentication",
      "User registration",
      "Password reset"
    ]
  },
  "dependencies": {
    "hard": [
      "auth-library v2.0.0",
      "database migration script"
    ],
    "soft": [
      "notification-service update"
    ],
    "temporal": [
      "Must deploy before notification-service update"
    ]
  },
  "recommendations": {
    "approval_path": "CAB Review + Director Approval",
    "additional_testing": "Performance testing, security penetration testing",
    "monitoring_enhancements": "Add custom dashboard for authentication metrics",
    "rollback_plan_adequacy": "Needs improvement - add data validation step",
    "deployment_window": "Off-peak hours (10 PM - 6 AM)",
    "communication_plan": "Notify all customers 48 hours in advance"
  }
}
```

## Integration Examples

### CI/CD Integration (GitHub Actions)

```yaml
name: Change Management Deployment

on:
  push:
    branches: [ main ]

jobs:
  create-change-request:
    runs-on: ubuntu-latest
    steps:
      - name: Checkout code
        uses: actions/checkout@v2

      - name: Create Change Request
        run: |
          curl -X POST "http://change-management.example.com/api/changes" \
            -H "Content-Type: application/json" \
            -H "Authorization: Bearer ${{ secrets.CHANGE_MGMT_API_KEY }}" \
            -d '{
              "title": "Deploy user-service v${{ github.ref_name }}",
              "description": "Automated deployment from GitHub Actions",
              "change_type": "CODE",
              "change_category": "STANDARD",
              "risk_level": "LOW",
              "priority_level": "P3",
              "business_justification": "Regular feature deployment",
              "implementation_notes": "Built from commit ${{ github.sha }}",
              "testing_strategy": "Automated tests passed in CI",
              "validation_criteria": "Health checks pass in production",
              "monitoring_plan": "Standard monitoring for 1 hour post-deployment"
            }'

  deploy-to-staging:
    needs: create-change-request
    runs-on: ubuntu-latest
    steps:
      - name: Deploy to Staging
        run: |
          # Your deployment commands here
          echo "Deploying to staging..."

  deploy-to-production:
    needs: deploy-to-staging
    runs-on: ubuntu-latest
    steps:
      - name: Get Change ID
        id: get-change-id
        run: |
          # Query the change request created earlier
          CHANGE_ID=$(curl -s -X GET "http://change-management.example.com/api/changes?search=Deploy user-service" \
            -H "Authorization: Bearer ${{ secrets.CHANGE_MGMT_API_KEY }}" | jq -r '.items[0].change_id')
          echo "::set-output name=change_id::$CHANGE_ID"

      - name: Submit for Approval
        run: |
          curl -X POST "http://change-management.example.com/api/changes/${{ steps.get-change-id.outputs.change_id }}/submit" \
            -H "Authorization: Bearer ${{ secrets.CHANGE_MGMT_API_KEY }}"

      - name: Deploy to Production
        run: |
          # Your production deployment commands here
          echo "Deploying to production..."

      - name: Mark as Deployed
        run: |
          curl -X POST "http://change-management.example.com/api/changes/${{ steps.get-change-id.outputs.change_id }}/deploy" \
            -H "Content-Type: application/json" \
            -H "Authorization: Bearer ${{ secrets.CHANGE_MGMT_API_KEY }}" \
            -d '{
              "deployed_by_id": "github-actions",
              "deployed_by_name": "GitHub Actions",
              "notes": "Automated deployment from commit ${{ github.sha }}"
            }'
```

### Slack Integration

```json
{
  "type": "section",
  "text": {
    "type": "mrkdwn",
    "text": "🚀 *Change Deployed: CR-20240215-0001*"
  }
},
{
  "type": "section",
  "fields": [
    {
      "type": "mrkdwn",
      "text": "*Title:*\nAdd email_verification_flag to users table"
    },
    {
      "type": "mrkdwn",
      "text": "*Status:*\nDEPLOYED"
    },
    {
      "type": "mrkdwn",
      "text": "*Deployed By:*\nDeployment Bot"
    },
    {
      "type": "mrkdwn",
      "text": "*Duration:*\n12 minutes"
    }
  ]
},
{
  "type": "actions",
  "elements": [
    {
      "type": "button",
      "text": {
        "type": "plain_text",
        "text": "View Details"
      },
      "url": "http://change-management.example.com/changes/CR-20240215-0001"
    },
    {
      "type": "button",
      "text": {
        "type": "plain_text",
        "text": "View Dashboard"
      },
      "url": "http://change-management.example.com/dashboard"
    }
  ]
}
```

## Reporting and Analytics

### Change Metrics Dashboard

```bash
# Get change metrics
curl -X GET "http://localhost:8000/api/changes/metrics?period=30d"
```

**Response**:

```json
{
  "period": "2024-01-15 to 2024-02-15",
  "total_changes": 42,
  "by_type": {
    "CODE": 18,
    "INFRASTRUCTURE": 8,
    "DATABASE": 6,
    "CONFIGURATION": 7,
    "SECURITY": 3
  },
  "by_risk_level": {
    "LOW": 25,
    "MEDIUM": 12,
    "HIGH": 4,
    "CRITICAL": 1
  },
  "by_status": {
    "DRAFT": 5,
    "SUBMITTED": 3,
    "UNDER_REVIEW": 8,
    "APPROVED": 10,
    "SCHEDULED": 6,
    "DEPLOYED": 8,
    "VERIFIED": 2
  },
  "success_metrics": {
    "approval_time_avg": "2.5 hours",
    "deployment_time_avg": "15 minutes",
    "change_failure_rate": "2.4%",
    "rollback_rate": "1.2%",
    "mean_time_to_deploy": "3.2 days"
  },
  "trends": {
    "changes_per_week": [
      {"week": "2024-01-15", "count": 8},
      {"week": "2024-01-22", "count": 10},
      {"week": "2024-01-29", "count": 12},
      {"week": "2024-02-05", "count": 10},
      {"week": "2024-02-12", "count": 2}
    ],
    "approval_time_trend": [
      {"week": "2024-01-15", "hours": 3.2},
      {"week": "2024-01-22", "hours": 2.8},
      {"week": "2024-01-29", "hours": 2.5},
      {"week": "2024-02-05", "hours": 2.1},
      {"week": "2024-02-12", "hours": 2.0}
    ]
  }
}
```

### Audit Trail Report

```bash
# Get audit trail for a specific change
curl -X GET "http://localhost:8000/api/changes/CR-20240215-0001/audit-trail"
```

**Response**:

```json
{
  "change_id": "CR-20240215-0001",
  "audit_trail": [
    {
      "action_type": "CHANGE_CREATED",
      "action_details": {
        "status": "DRAFT"
      },
      "performed_by_name": "John Doe",
      "performed_by_email": "john.doe@example.com",
      "performed_at": "2024-02-01T10:00:00Z"
    },
    {
      "action_type": "CHANGE_UPDATED",
      "action_details": {
        "fields_updated": ["implementation_notes", "testing_strategy"]
      },
      "performed_by_name": "John Doe",
      "performed_by_email": "john.doe@example.com",
      "performed_at": "2024-02-01T10:15:00Z"
    },
    {
      "action_type": "CHANGE_SUBMITTED",
      "action_details": {
        "from_status": "DRAFT",
        "to_status": "SUBMITTED"
      },
      "performed_by_name": "John Doe",
      "performed_by_email": "john.doe@example.com",
      "performed_at": "2024-02-01T10:30:00Z"
    },
    {
      "action_type": "CHANGE_APPROVED",
      "action_details": {
        "approver": "Jane Smith",
        "role": "SERVICE_OWNER"
      },
      "performed_by_name": "Jane Smith",
      "performed_by_email": "jane.smith@example.com",
      "performed_at": "2024-02-01T11:00:00Z"
    },
    {
      "action_type": "CHANGE_APPROVED",
      "action_details": {
        "approver": "Bob Johnson",
        "role": "TECH_LEAD"
      },
      "performed_by_name": "Bob Johnson",
      "performed_by_email": "bob.johnson@example.com",
      "performed_at": "2024-02-01T11:30:00Z"
    },
    {
      "action_type": "CHANGE_APPROVED",
      "action_details": {
        "approver": "Alice Chen",
        "role": "QA_LEAD"
      },
      "performed_by_name": "Alice Chen",
      "performed_by_email": "alice.chen@example.com",
      "performed_at": "2024-02-01T12:00:00Z"
    },
    {
      "action_type": "CHANGE_SCHEDULED",
      "action_details": {
        "window_start": "2024-02-15T14:00:00Z",
        "window_end": "2024-02-15T16:00:00Z"
      },
      "performed_by_name": "John Doe",
      "performed_by_email": "john.doe@example.com",
      "performed_at": "2024-02-01T12:30:00Z"
    },
    {
      "action_type": "CHANGE_DEPLOYED",
      "action_details": {
        "deployed_by": "Deployment Bot"
      },
      "performed_by_name": "Deployment Bot",
      "performed_by_email": "deploy@example.com",
      "performed_at": "2024-02-15T14:15:00Z"
    },
    {
      "action_type": "COMMENT_ADDED",
      "action_details": {
        "comment_id": "abc123",
        "author": "Monitoring System"
      },
      "performed_by_name": "Monitoring System",
      "performed_by_email": "monitor@example.com",
      "performed_at": "2024-02-15T14:30:00Z"
    }
  ]
}
```

## Best Practices

### Change Request Creation

1. **Be Specific**: Provide clear, detailed descriptions
2. **Justify Business Value**: Explain why the change is needed
3. **Document Dependencies**: List all dependencies explicitly
4. **Plan Rollback**: Always include a comprehensive rollback plan
5. **Assess Risk Honestly**: Don't underestimate impact

### Approval Process

1. **Review Thoroughly**: Check all aspects of the change
2. **Ask Questions**: Clarify anything unclear
3. **Document Decisions**: Record approval/rejection reasons
4. **Escalate When Needed**: Don't hesitate to involve CAB for complex changes
5. **Communicate**: Keep stakeholders informed

### Deployment

1. **Follow the Plan**: Stick to the documented deployment steps
2. **Monitor Closely**: Watch metrics during deployment
3. **Communicate Status**: Provide regular updates
4. **Be Ready to Rollback**: Have rollback plan ready
5. **Validate Post-Deployment**: Confirm success before declaring complete

### Rollback

1. **Act Quickly**: Don't wait if issues are detected
2. **Follow Procedure**: Use the documented rollback steps
3. **Communicate**: Notify all stakeholders immediately
4. **Investigate**: Determine root cause after rollback
5. **Plan Next Steps**: Decide whether to fix and redeploy or abandon

## Common Patterns

### Canary Deployment

```json
{
  "deployment_steps": [
    {
      "step_number": 1,
      "description": "Deploy to 5% of production traffic",
      "command": "kubectl apply -f canary-5percent.yaml",
      "expected_duration_minutes": 5
    },
    {
      "step_number": 2,
      "description": "Monitor for 30 minutes",
      "script_path": "scripts/monitor_canary.py",
      "expected_duration_minutes": 30
    },
    {
      "step_number": 3,
      "description": "Deploy to 25% of production traffic",
      "command": "kubectl apply -f canary-25percent.yaml",
      "expected_duration_minutes": 5
    },
    {
      "step_number": 4,
      "description": "Monitor for 30 minutes",
      "script_path": "scripts/monitor_canary.py",
      "expected_duration_minutes": 30
    },
    {
      "step_number": 5,
      "description": "Deploy to 100% of production traffic",
      "command": "kubectl apply -f production-100percent.yaml",
      "expected_duration_minutes": 5
    }
  ]
}
```

### Blue-Green Deployment

```json
{
  "deployment_steps": [
    {
      "step_number": 1,
      "description": "Deploy new version to green environment",
      "command": "kubectl apply -f green-environment.yaml",
      "expected_duration_minutes": 10
    },
    {
      "step_number": 2,
      "description": "Run smoke tests on green environment",
      "script_path": "tests/smoke/test_green.py",
      "expected_duration_minutes": 5
    },
    {
      "step_number": 3,
      "description": "Switch traffic to green environment",
      "command": "kubectl apply -f switch-to-green.yaml",
      "expected_duration_minutes": 2
    },
    {
      "step_number": 4,
      "description": "Monitor green environment",
      "script_path": "scripts/monitor_green.py",
      "expected_duration_minutes": 30
    },
    {
      "step_number": 5,
      "description": "Decommission blue environment",
      "command": "kubectl delete -f blue-environment.yaml",
      "expected_duration_minutes": 5
    }
  ],
  "rollback_steps": [
    {
      "step_number": 1,
      "description": "Switch traffic back to blue environment",
      "command": "kubectl apply -f switch-to-blue.yaml",
      "expected_duration_minutes": 2
    },
    {
      "step_number": 2,
      "description": "Decommission green environment",
      "command": "kubectl delete -f green-environment.yaml",
      "expected_duration_minutes": 5
    }
  ]
}
```

## Troubleshooting Examples

### Deployment Failure

**Scenario**: Deployment fails with database connection errors

**Actions**:

1. Check deployment logs
2. Verify database connectivity
3. Rollback if needed
4. Investigate root cause
5. Fix and redeploy

```bash
# Check deployment status
curl -X GET "http://localhost:8000/api/changes/CR-20240215-0001"

# If failed, initiate rollback
curl -X POST "http://localhost:8000/api/changes/CR-20240215-0001/rollback" \
  -H "Content-Type: application/json" \
  -d '{
    "initiated_by_id": "789e4567-e89b-12d3-a456-426614174000",
    "initiated_by_name": "John Doe",
    "reason": "Database connection errors during deployment",
    "notes": "Investigating database connectivity issues"
  }'

# Add comment explaining issue
curl -X POST "http://localhost:8000/api/changes/CR-20240215-0001/comments" \
  -H "Content-Type: application/json" \
  -d '{
    "content": "Deployment failed due to database connection timeout. Investigating network connectivity between Kubernetes cluster and database."
  }'
```

### Approval Delay

**Scenario**: Change request stuck in approval process

**Actions**:

1. Check approval workflow
2. Identify bottleneck
3. Escalate if needed
4. Communicate with approvers

```bash
# Get change details to see approval status
curl -X GET "http://localhost:8000/api/changes/CR-20240215-0001"

# Add comment to escalate
curl -X POST "http://localhost:8000/api/changes/CR-20240215-0001/comments" \
  -H "Content-Type: application/json" \
  -d '{
    "content": "@security-team This change request has been pending security review for 3 days. Can we get an update on the status?"
  }'
```

## Advanced Examples

### Multi-Phase Deployment

```json
{
  "title": "Multi-phase database migration with zero downtime",
  "description": "Complex database migration requiring multiple phases to maintain availability",
  "change_type": "DATABASE",
  "risk_level": "HIGH",
  "deployment_steps": [
    {
      "step_number": 1,
      "description": "Phase 1: Add new columns to tables",
      "command": "kubectl exec postgres-0 -- psql -U postgres -d main -f phase1_add_columns.sql",
      "expected_duration_minutes": 5
    },
    {
      "step_number": 2,
      "description": "Phase 2: Deploy backward-compatible code",
      "command": "kubectl apply -f phase2_backward_compatible.yaml",
      "expected_duration_minutes": 10
    },
    {
      "step_number": 3,
      "description": "Phase 3: Run data migration in batches",
      "script_path": "scripts/phase3_data_migration.py",
      "expected_duration_minutes": 120
    },
    {
      "step_number": 4,
      "description": "Phase 4: Verify data migration completeness",
      "script_path": "scripts/phase4_verify_migration.py",
      "expected_duration_minutes": 30
    },
    {
      "step_number": 5,
      "description": "Phase 5: Deploy forward-only code",
      "command": "kubectl apply -f phase5_forward_only.yaml",
      "expected_duration_minutes": 10
    },
    {
      "step_number": 6,
      "description": "Phase 6: Remove old columns",
      "command": "kubectl exec postgres-0 -- psql -U postgres -d main -f phase6_remove_columns.sql",
      "expected_duration_minutes": 5
    }
  ],
  "rollback_steps": [
    {
      "step_number": 1,
      "description": "Rollback code to previous version",
      "command": "kubectl rollout undo deployment/app -n production",
      "expected_duration_minutes": 5
    },
    {
      "step_number": 2,
      "description": "Restore database from backup if needed",
      "command": "kubectl exec postgres-0 -- pg_restore -U postgres -d main /backups/pre_migration.dump",
      "expected_duration_minutes": 30
    }
  ]
}
```

### Cross-Team Coordination

```json
{
  "title": "API version upgrade with multiple team dependencies",
  "description": "Upgrade REST API from v1 to v2 requiring coordination across 5 teams",
  "change_type": "CODE",
  "risk_level": "HIGH",
  "affected_systems": [
    {
      "system_name": "api-gateway",
      "system_type": "microservice",
      "owner_team": "api-team",
      "owner_email": "api-team@example.com"
    },
    {
      "system_name": "mobile-app",
      "system_type": "mobile application",
      "owner_team": "mobile-team",
      "owner_email": "mobile-team@example.com"
    },
    {
      "system_name": "web-portal",
      "system_type": "web application",
      "owner_team": "web-team",
      "owner_email": "web-team@example.com"
    },
    {
      "system_name": "analytics-service",
      "system_type": "microservice",
      "owner_team": "data-team",
      "owner_email": "data-team@example.com"
    },
    {
      "system_name": "notification-service",
      "system_type": "microservice",
      "owner_team": "notifications-team",
      "owner_email": "notifications-team@example.com"
    }
  ],
  "dependencies": [
    {
      "dependency_type": "TEMPORAL",
      "dependent_on": "mobile-app v2.1.0",
      "notes": "Mobile app must be updated before API gateway"
    },
    {
      "dependency_type": "TEMPORAL",
      "dependent_on": "web-portal v3.2.0",
      "notes": "Web portal must be updated before API gateway"
    },
    {
      "dependency_type": "TEMPORAL",
      "dependent_on": "analytics-service v1.5.0",
      "notes": "Analytics service must be updated within 24 hours of API gateway"
    },
    {
      "dependency_type": "TEMPORAL",
      "dependent_on": "notification-service v1.2.0",
      "notes": "Notification service must be updated within 24 hours of API gateway"
    }
  ],
  "deployment_steps": [
    {
      "step_number": 1,
      "description": "Coordinate pre-deployment meeting with all teams",
      "command": "echo 'Pre-deployment meeting' | mail -s 'API v2 Upgrade Meeting' all-teams@example.com",
      "expected_duration_minutes": 60
    },
    {
      "step_number": 2,
      "description": "Deploy updated mobile app",
      "command": "fastlane deploy_to_production version:2.1.0",
      "expected_duration_minutes": 30
    },
    {
      "step_number": 3,
      "description": "Deploy updated web portal",
      "command": "kubectl apply -f web-portal-v3.2.0.yaml",
      "expected_duration_minutes": 10
    },
    {
      "step_number": 4,
      "description": "Deploy API gateway v2",
      "command": "kubectl apply -f api-gateway-v2.yaml",
      "expected_duration_minutes": 15
    },
    {
      "step_number": 5,
      "description": "Monitor all systems for 1 hour",
      "script_path": "scripts/monitor_api_v2_upgrade.py",
      "expected_duration_minutes": 60
    },
    {
      "step_number": 6,
      "description": "Deploy updated analytics service",
      "command": "kubectl apply -f analytics-service-v1.5.0.yaml",
      "expected_duration_minutes": 10
    },
    {
      "step_number": 7,
      "description": "Deploy updated notification service",
      "command": "kubectl apply -f notification-service-v1.2.0.yaml",
      "expected_duration_minutes": 10
    },
    {
      "step_number": 8,
      "description": "Coordinate post-deployment review",
      "command": "echo 'Post-deployment review' | mail -s 'API v2 Upgrade Review' all-teams@example.com",
      "expected_duration_minutes": 60
    }
  ]
}
```

## Conclusion

These examples demonstrate the flexibility and power of the Change Management System. The system can handle:

- Simple, low-risk changes with minimal overhead
- Complex, high-risk changes with comprehensive controls
- Emergency changes with expedited workflows
- Multi-team coordination for large initiatives
- Various deployment strategies (canary, blue-green, phased)
- Complete audit trail and compliance reporting

For more information, refer to the main documentation and API reference.
