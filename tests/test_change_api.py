#!/usr/bin/env python3
"""
Test suite for Change Management API
"""

import pytest
from fastapi.testclient import TestClient
from uuid import uuid4
from datetime import datetime, timedelta

from src.main import app
from src.models.change_request import (
    ChangeType,
    ChangeCategory,
    RiskLevel,
    PriorityLevel,
    ChangeStatus
)


client = TestClient(app)


@pytest.fixture(scope="module")
def test_data():
    """Test data for change requests"""
    return {
        "valid_change_request": {
            "title": "Update user authentication service",
            "description": "Upgrade authentication library to fix security vulnerability",
            "change_type": ChangeType.SECURITY.value,
            "change_category": ChangeCategory.STANDARD.value,
            "risk_level": RiskLevel.MEDIUM.value,
            "priority_level": PriorityLevel.P1.value,
            "target_deployment_date": (datetime.utcnow() + timedelta(days=7)).isoformat(),
            "estimated_duration_minutes": 30,
            "rollback_duration_minutes": 15,
            "business_justification": "Critical security patch for CVE-2023-12345",
            "implementation_notes": "Requires database migration for new token format",
            "testing_strategy": "Unit tests, integration tests, penetration testing",
            "validation_criteria": "All authentication flows work, no security vulnerabilities detected",
            "monitoring_plan": "Monitor error rates, authentication latency, and failed login attempts",
            "impact_assessment_score": 2.5,
            "affected_systems": [
                {
                    "system_name": "auth-service",
                    "system_type": "microservice",
                    "component": "authentication",
                    "impact_description": "Library upgrade and token format change",
                    "owner_team": "security-team",
                    "owner_email": "security@example.com",
                    "criticality_level": "HIGH"
                }
            ],
            "dependencies": [
                {
                    "dependency_type": "HARD",
                    "dependent_on": "auth-library v2.0.0",
                    "version_requirement": ">=2.0.0",
                    "criticality_level": "HIGH",
                    "notes": "Required for security fix"
                }
            ],
            "deployment_steps": [
                {
                    "step_number": 1,
                    "description": "Deploy to staging environment",
                    "command": "kubectl apply -f auth-service-staging.yaml",
                    "expected_duration_minutes": 5
                },
                {
                    "step_number": 2,
                    "description": "Run integration tests",
                    "script_path": "tests/integration/test_auth.py",
                    "expected_duration_minutes": 10
                },
                {
                    "step_number": 3,
                    "description": "Deploy to production",
                    "command": "kubectl apply -f auth-service-production.yaml",
                    "expected_duration_minutes": 5
                }
            ],
            "rollback_steps": [
                {
                    "step_number": 1,
                    "description": "Rollback production deployment",
                    "command": "kubectl rollout undo deployment/auth-service -n production",
                    "expected_duration_minutes": 3
                },
                {
                    "step_number": 2,
                    "description": "Notify security team",
                    "command": "echo 'Rollback completed' | mail -s 'Auth Service Rollback' security@example.com",
                    "expected_duration_minutes": 1
                }
            ]
        },
        "emergency_change_request": {
            "title": "Critical security patch for SQL injection vulnerability",
            "description": "Emergency patch for CVE-2023-99999",
            "change_type": ChangeType.SECURITY.value,
            "change_category": ChangeCategory.EMERGENCY.value,
            "risk_level": RiskLevel.CRITICAL.value,
            "priority_level": PriorityLevel.P0.value,
            "estimated_duration_minutes": 15,
            "rollback_duration_minutes": 5,
            "business_justification": "Active exploits detected in the wild",
            "testing_strategy": "Basic functionality testing only",
            "validation_criteria": "No SQL injection vulnerabilities, basic auth flows work",
            "monitoring_plan": "Monitor for SQL injection attempts and authentication failures"
        }
    }


def test_create_change_request(test_data):
    """Test creating a new change request"""
    response = client.post("/api/changes", json=test_data["valid_change_request"])
    
    assert response.status_code == 201
    data = response.json()
    
    assert "id" in data
    assert "change_id" in data
    assert data["title"] == test_data["valid_change_request"]["title"]
    assert data["status"] == ChangeStatus.DRAFT.value
    assert data["change_type"] == ChangeType.SECURITY.value
    assert data["risk_level"] == RiskLevel.MEDIUM.value


def test_list_change_requests():
    """Test listing change requests"""
    response = client.get("/api/changes")
    
    assert response.status_code == 200
    data = response.json()
    
    assert "items" in data
    assert "total" in data
    assert "page" in data
    assert "page_size" in data


def test_get_change_request_detail():
    """Test getting detailed change request information"""
    # First create a change request
    create_response = client.post("/api/changes", json=test_data["valid_change_request"])
    assert create_response.status_code == 201
    change_id = create_response.json()["change_id"]
    
    # Get the detail
    response = client.get(f"/api/changes/{change_id}")
    
    assert response.status_code == 200
    data = response.json()
    
    assert data["change_id"] == change_id
    assert "affected_systems" in data
    assert "dependencies" in data
    assert "deployment_steps" in data
    assert "rollback_steps" in data
    assert "approval_workflow" in data


def test_submit_change_request(test_data):
    """Test submitting a change request for review"""
    # Create a change request
    create_response = client.post("/api/changes", json=test_data["valid_change_request"])
    assert create_response.status_code == 201
    change_id = create_response.json()["change_id"]
    
    # Submit it
    response = client.post(f"/api/changes/{change_id}/submit")
    
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == ChangeStatus.SUBMITTED.value


def test_approve_change_request(test_data):
    """Test approving a change request"""
    # Create and submit a change request
    create_response = client.post("/api/changes", json=test_data["valid_change_request"])
    assert create_response.status_code == 201
    change_id = create_response.json()["change_id"]
    
    submit_response = client.post(f"/api/changes/{change_id}/submit")
    assert submit_response.status_code == 200
    
    # Approve it (as tech lead)
    response = client.post(
        f"/api/changes/{change_id}/approve",
        json={"comments": "Approved after technical review"}
    )
    
    assert response.status_code == 200
    data = response.json()
    assert data["status"] in [ChangeStatus.UNDER_REVIEW.value, ChangeStatus.APPROVED.value]


def test_schedule_change_request(test_data):
    """Test scheduling a change request"""
    # Create, submit, and approve a change request
    create_response = client.post("/api/changes", json=test_data["valid_change_request"])
    assert create_response.status_code == 201
    change_id = create_response.json()["change_id"]
    
    submit_response = client.post(f"/api/changes/{change_id}/submit")
    assert submit_response.status_code == 200
    
    # Approve it (as tech lead)
    approve_response = client.post(
        f"/api/changes/{change_id}/approve",
        json={"comments": "Approved after technical review"}
    )
    assert approve_response.status_code == 200
    
    # Schedule it
    schedule_data = {
        "scheduled_window_start": (datetime.utcnow() + timedelta(days=2)).isoformat(),
        "scheduled_window_end": (datetime.utcnow() + timedelta(days=2, hours=2)).isoformat(),
        "notes": "Scheduled during maintenance window"
    }
    
    response = client.post(f"/api/changes/{change_id}/schedule", json=schedule_data)
    
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == ChangeStatus.SCHEDULED.value


def test_deploy_change_request(test_data):
    """Test deploying a change request"""
    # Create, submit, approve, and schedule a change request
    create_response = client.post("/api/changes", json=test_data["valid_change_request"])
    assert create_response.status_code == 201
    change_id = create_response.json()["change_id"]
    
    submit_response = client.post(f"/api/changes/{change_id}/submit")
    assert submit_response.status_code == 200
    
    approve_response = client.post(
        f"/api/changes/{change_id}/approve",
        json={"comments": "Approved after technical review"}
    )
    assert approve_response.status_code == 200
    
    schedule_data = {
        "scheduled_window_start": datetime.utcnow().isoformat(),
        "scheduled_window_end": (datetime.utcnow() + timedelta(hours=2)).isoformat(),
        "notes": "Scheduled during maintenance window"
    }
    
    schedule_response = client.post(f"/api/changes/{change_id}/schedule", json=schedule_data)
    assert schedule_response.status_code == 200
    
    # Deploy it
    deploy_data = {
        "deployed_by_id": str(uuid4()),
        "deployed_by_name": "Deployment Bot",
        "notes": "Automated deployment"
    }
    
    response = client.post(f"/api/changes/{change_id}/deploy", json=deploy_data)
    
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == ChangeStatus.IN_PROGRESS.value


def test_rollback_change_request(test_data):
    """Test rolling back a change request"""
    # Create, submit, approve, schedule, and deploy a change request
    create_response = client.post("/api/changes", json=test_data["valid_change_request"])
    assert create_response.status_code == 201
    change_id = create_response.json()["change_id"]
    
    submit_response = client.post(f"/api/changes/{change_id}/submit")
    assert submit_response.status_code == 200
    
    approve_response = client.post(
        f"/api/changes/{change_id}/approve",
        json={"comments": "Approved after technical review"}
    )
    assert approve_response.status_code == 200
    
    schedule_data = {
        "scheduled_window_start": datetime.utcnow().isoformat(),
        "scheduled_window_end": (datetime.utcnow() + timedelta(hours=2)).isoformat(),
        "notes": "Scheduled during maintenance window"
    }
    
    schedule_response = client.post(f"/api/changes/{change_id}/schedule", json=schedule_data)
    assert schedule_response.status_code == 200
    
    deploy_data = {
        "deployed_by_id": str(uuid4()),
        "deployed_by_name": "Deployment Bot",
        "notes": "Automated deployment"
    }
    
    deploy_response = client.post(f"/api/changes/{change_id}/deploy", json=deploy_data)
    assert deploy_response.status_code == 200
    
    # Rollback it
    rollback_data = {
        "initiated_by_id": str(uuid4()),
        "initiated_by_name": "Monitoring System",
        "reason": "High error rate detected after deployment",
        "notes": "Automated rollback triggered"
    }
    
    response = client.post(f"/api/changes/{change_id}/rollback", json=rollback_data)
    
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == ChangeStatus.ROLLBACK_INITIATED.value


def test_get_audit_trail(test_data):
    """Test getting audit trail for a change request"""
    # Create a change request
    create_response = client.post("/api/changes", json=test_data["valid_change_request"])
    assert create_response.status_code == 201
    change_id = create_response.json()["change_id"]
    
    # Get audit trail
    response = client.get(f"/api/changes/{change_id}/audit-trail")
    
    assert response.status_code == 200
    data = response.json()
    
    assert data["change_id"] == change_id
    assert "audit_trail" in data
    assert len(data["audit_trail"]) > 0


def test_add_comment(test_data):
    """Test adding a comment to a change request"""
    # Create a change request
    create_response = client.post("/api/changes", json=test_data["valid_change_request"])
    assert create_response.status_code == 201
    change_id = create_response.json()["change_id"]
    
    # Add a comment
    comment_data = {"content": "This change looks good, but let's verify the rollback plan."}
    response = client.post(f"/api/changes/{change_id}/comments", json=comment_data)
    
    assert response.status_code == 200
    data = response.json()
    assert "comment_id" in data


def test_cancel_change_request(test_data):
    """Test cancelling a change request"""
    # Create a change request
    create_response = client.post("/api/changes", json=test_data["valid_change_request"])
    assert create_response.status_code == 201
    change_id = create_response.json()["change_id"]
    
    # Cancel it
    reason = "Business priorities have changed"
    response = client.post(f"/api/changes/{change_id}/cancel?reason={reason}")
    
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == ChangeStatus.CANCELLED.value


def test_filter_change_requests(test_data):
    """Test filtering change requests"""
    # Create multiple change requests
    for i in range(3):
        request_data = test_data["valid_change_request"].copy()
        request_data["title"] = f"Test Change {i}"
        request_data["risk_level"] = RiskLevel.LOW.value if i % 2 == 0 else RiskLevel.MEDIUM.value
        
        response = client.post("/api/changes", json=request_data)
        assert response.status_code == 201
    
    # Filter by risk level
    response = client.get("/api/changes?risk_level=LOW")
    assert response.status_code == 200
    data = response.json()
    
    assert data["total"] >= 1
    for item in data["items"]:
        assert item["risk_level"] == RiskLevel.LOW.value


def test_emergency_change_flow(test_data):
    """Test emergency change request flow"""
    # Create emergency change request
    response = client.post("/api/changes", json=test_data["emergency_change_request"])
    assert response.status_code == 201
    change_id = response.json()["change_id"]
    
    # Verify it's marked as emergency
    detail_response = client.get(f"/api/changes/{change_id}")
    assert detail_response.status_code == 200
    data = detail_response.json()
    
    assert data["change_category"] == ChangeCategory.EMERGENCY.value
    assert data["risk_level"] == RiskLevel.CRITICAL.value
    assert data["priority_level"] == PriorityLevel.P0.value


def test_health_check():
    """Test health check endpoint"""
    response = client.get("/health")
    
    assert response.status_code == 200
    data = response.json()
    
    assert data["status"] == "healthy"
    assert "timestamp" in data


def test_root_endpoint():
    """Test root endpoint"""
    response = client.get("/")
    
    assert response.status_code == 200
    data = response.json()
    
    assert "message" in data
    assert "version" in data
    assert "docs" in data


if __name__ == "__main__":
    pytest.main([__file__, "-v", "-s"])
