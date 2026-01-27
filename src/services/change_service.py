import asyncio
from datetime import datetime, timedelta
from typing import List, Optional, Dict, Any
from uuid import UUID, uuid4

from src.database.db import database
from src.models.change_request import (
    ChangeRequestCreate,
    ChangeRequestUpdate,
    ChangeRequestResponse,
    ChangeRequestDetailResponse,
    ChangeRequestListResponse,
    AffectedSystem,
    ChangeDependency,
    DeploymentStep,
    RollbackStep,
    MonitoringMetric,
    ApprovalWorkflow,
    ChangeComment,
    ChangeAttachment,
    ChangeStatus,
    ApprovalStatus,
    ApproverRole
)


class ChangeService:
    
    @staticmethod
    def generate_change_id() -> str:
        """Generate a unique change ID"""
        now = datetime.utcnow()
        # Format: CR-YYYYMMDD-XXXX (e.g., CR-20240115-0001)
        date_str = now.strftime("%Y%m%d")
        # In production, this would query the database for the next sequence number
        # For now, we'll use a random 4-digit number
        import random
        seq = f"{random.randint(0, 9999):04d}"
        return f"CR-{date_str}-{seq}"
    
    @staticmethod
    async def create_change_request(
        change_request: ChangeRequestCreate,
        requester_id: UUID,
        requester_name: str,
        requester_email: str,
        requester_team: Optional[str],
        change_id: str
    ) -> ChangeRequestResponse:
        """Create a new change request"""
        async with database.transaction():
            # Insert main change request
            query = """
                INSERT INTO change_requests (
                    id, change_id, title, description, requester_id, requester_name, 
                    requester_email, requester_team, change_type, change_category, 
                    risk_level, priority_level, status, target_deployment_date, 
                    estimated_duration_minutes, rollback_duration_minutes, 
                    business_justification, implementation_notes, testing_strategy, 
                    validation_criteria, monitoring_plan, impact_assessment_score
                ) VALUES (
                    :id, :change_id, :title, :description, :requester_id, :requester_name,
                    :requester_email, :requester_team, :change_type, :change_category,
                    :risk_level, :priority_level, :status, :target_deployment_date,
                    :estimated_duration_minutes, :rollback_duration_minutes,
                    :business_justification, :implementation_notes, :testing_strategy,
                    :validation_criteria, :monitoring_plan, :impact_assessment_score
                ) RETURNING *
            """
            
            values = {
                "id": uuid4(),
                "change_id": change_id,
                "title": change_request.title,
                "description": change_request.description,
                "requester_id": requester_id,
                "requester_name": requester_name,
                "requester_email": requester_email,
                "requester_team": requester_team,
                "change_type": change_request.change_type.value,
                "change_category": change_request.change_category.value,
                "risk_level": change_request.risk_level.value,
                "priority_level": change_request.priority_level.value,
                "status": ChangeStatus.DRAFT.value,
                "target_deployment_date": change_request.target_deployment_date,
                "estimated_duration_minutes": change_request.estimated_duration_minutes,
                "rollback_duration_minutes": change_request.rollback_duration_minutes,
                "business_justification": change_request.business_justification,
                "implementation_notes": change_request.implementation_notes,
                "testing_strategy": change_request.testing_strategy,
                "validation_criteria": change_request.validation_criteria,
                "monitoring_plan": change_request.monitoring_plan,
                "impact_assessment_score": change_request.impact_assessment_score
            }
            
            created = await database.fetch_one(query, values)
            
            # Insert affected systems
            if change_request.affected_systems:
                for system in change_request.affected_systems:
                    system_query = """
                        INSERT INTO affected_systems (
                            id, change_request_id, system_name, system_type, 
                            component, impact_description, owner_team, owner_email, criticality_level
                        ) VALUES (
                            :id, :change_request_id, :system_name, :system_type,
                            :component, :impact_description, :owner_team, :owner_email, :criticality_level
                        )
                    """
                    system_values = {
                        "id": uuid4(),
                        "change_request_id": created["id"],
                        "system_name": system.system_name,
                        "system_type": system.system_type,
                        "component": system.component,
                        "impact_description": system.impact_description,
                        "owner_team": system.owner_team,
                        "owner_email": system.owner_email,
                        "criticality_level": system.criticality_level
                    }
                    await database.execute(system_query, system_values)
            
            # Insert dependencies
            if change_request.dependencies:
                for dependency in change_request.dependencies:
                    dep_query = """
                        INSERT INTO change_dependencies (
                            id, change_request_id, dependency_type, dependent_on,
                            version_requirement, criticality_level, notes
                        ) VALUES (
                            :id, :change_request_id, :dependency_type, :dependent_on,
                            :version_requirement, :criticality_level, :notes
                        )
                    """
                    dep_values = {
                        "id": uuid4(),
                        "change_request_id": created["id"],
                        "dependency_type": dependency.dependency_type,
                        "dependent_on": dependency.dependent_on,
                        "version_requirement": dependency.version_requirement,
                        "criticality_level": dependency.criticality_level,
                        "notes": dependency.notes
                    }
                    await database.execute(dep_query, dep_values)
            
            # Insert deployment steps
            if change_request.deployment_steps:
                for step in change_request.deployment_steps:
                    step_query = """
                        INSERT INTO deployment_steps (
                            id, change_request_id, step_number, description, command,
                            script_path, expected_duration_minutes
                        ) VALUES (
                            :id, :change_request_id, :step_number, :description, :command,
                            :script_path, :expected_duration_minutes
                        )
                    """
                    step_values = {
                        "id": uuid4(),
                        "change_request_id": created["id"],
                        "step_number": step.step_number,
                        "description": step.description,
                        "command": step.command,
                        "script_path": step.script_path,
                        "expected_duration_minutes": step.expected_duration_minutes
                    }
                    await database.execute(step_query, step_values)
            
            # Insert rollback steps
            if change_request.rollback_steps:
                for step in change_request.rollback_steps:
                    step_query = """
                        INSERT INTO rollback_steps (
                            id, change_request_id, step_number, description, command,
                            script_path, expected_duration_minutes
                        ) VALUES (
                            :id, :change_request_id, :step_number, :description, :command,
                            :script_path, :expected_duration_minutes
                        )
                    """
                    step_values = {
                        "id": uuid4(),
                        "change_request_id": created["id"],
                        "step_number": step.step_number,
                        "description": step.description,
                        "command": step.command,
                        "script_path": step.script_path,
                        "expected_duration_minutes": step.expected_duration_minutes
                    }
                    await database.execute(step_query, step_values)
            
            # Create initial approval workflow based on risk level
            await ChangeService._create_approval_workflow(created["id"], change_request)
            
            return ChangeRequestResponse(**created)
    
    @staticmethod
    async def _create_approval_workflow(change_request_id: UUID, change_request: ChangeRequestCreate):
        """Create approval workflow based on change type and risk level"""
        # Define approval workflows based on risk level
        approval_workflows = {
            "LOW": [
                {"role": ApproverRole.SERVICE_OWNER, "order": 1},
                {"role": ApproverRole.QA_LEAD, "order": 2}
            ],
            "MEDIUM": [
                {"role": ApproverRole.SERVICE_OWNER, "order": 1},
                {"role": ApproverRole.TECH_LEAD, "order": 2},
                {"role": ApproverRole.QA_LEAD, "order": 3}
            ],
            "HIGH": [
                {"role": ApproverRole.SERVICE_OWNER, "order": 1},
                {"role": ApproverRole.TECH_LEAD, "order": 2},
                {"role": ApproverRole.QA_LEAD, "order": 3},
                {"role": ApproverRole.SECURITY_LEAD, "order": 4},
                {"role": ApproverRole.OPERATIONS_LEAD, "order": 5}
            ],
            "CRITICAL": [
                {"role": ApproverRole.SERVICE_OWNER, "order": 1},
                {"role": ApproverRole.TECH_LEAD, "order": 2},
                {"role": ApproverRole.QA_LEAD, "order": 3},
                {"role": ApproverRole.SECURITY_LEAD, "order": 4},
                {"role": ApproverRole.OPERATIONS_LEAD, "order": 5},
                {"role": ApproverRole.EXECUTIVE_SPONSOR, "order": 6}
            ]
        }
        
        workflows = approval_workflows.get(change_request.risk_level.value, [])
        
        for workflow in workflows:
            query = """
                INSERT INTO approval_workflow (
                    id, change_request_id, approver_role, order_index
                ) VALUES (
                    :id, :change_request_id, :approver_role, :order_index
                )
            """
            values = {
                "id": uuid4(),
                "change_request_id": change_request_id,
                "approver_role": workflow["role"].value,
                "order_index": workflow["order"]
            }
            await database.execute(query, values)
    
    @staticmethod
    async def list_change_requests(
        status: Optional[List[ChangeStatus]] = None,
        change_type: Optional[str] = None,
        risk_level: Optional[str] = None,
        requester_id: Optional[UUID] = None,
        page: int = 1,
        page_size: int = 20,
        search: Optional[str] = None
    ) -> ChangeRequestListResponse:
        """List change requests with filtering"""
        offset = (page - 1) * page_size
        
        # Build WHERE clause
        where_clauses = []
        params = {}
        
        if status:
            where_clauses.append(f"status = ANY(:status)")
            params["status"] = [s.value for s in status]
        
        if change_type:
            where_clauses.append("change_type = :change_type")
            params["change_type"] = change_type
        
        if risk_level:
            where_clauses.append("risk_level = :risk_level")
            params["risk_level"] = risk_level
        
        if requester_id:
            where_clauses.append("requester_id = :requester_id")
            params["requester_id"] = requester_id
        
        if search:
            where_clauses.append("(title ILIKE :search OR description ILIKE :search OR change_id ILIKE :search)")
            params["search"] = f"%{search}%"
        
        where_clause = "WHERE " + " AND ".join(where_clauses) if where_clauses else ""
        
        # Count query
        count_query = f"SELECT COUNT(*) FROM change_requests {where_clause}"
        total = await database.fetch_val(count_query, params)
        
        # Main query
        query = f"""
            SELECT * FROM change_requests
            {where_clause}
            ORDER BY created_at DESC
            LIMIT :limit OFFSET :offset
        """
        params["limit"] = page_size
        params["offset"] = offset
        
        items = await database.fetch_all(query, params)
        
        return ChangeRequestListResponse(
            items=[ChangeRequestResponse(**item) for item in items],
            total=total,
            page=page,
            page_size=page_size
        )
    
    @staticmethod
    async def get_change_request_by_id(change_id: str) -> Optional[ChangeRequestResponse]:
        """Get change request by ID"""
        query = "SELECT * FROM change_requests WHERE change_id = :change_id"
        result = await database.fetch_one(query, {"change_id": change_id})
        return ChangeRequestResponse(**result) if result else None
    
    @staticmethod
    async def get_change_request_detail(change_request_id: UUID) -> ChangeRequestDetailResponse:
        """Get detailed change request information"""
        # Get main request
        query = "SELECT * FROM change_requests WHERE id = :id"
        request = await database.fetch_one(query, {"id": change_request_id})
        if not request:
            raise ValueError("Change request not found")
        
        # Get affected systems
        systems_query = "SELECT * FROM affected_systems WHERE change_request_id = :id ORDER BY system_name"
        systems = await database.fetch_all(systems_query, {"id": change_request_id})
        
        # Get dependencies
        deps_query = "SELECT * FROM change_dependencies WHERE change_request_id = :id ORDER BY dependency_type, dependent_on"
        dependencies = await database.fetch_all(deps_query, {"id": change_request_id})
        
        # Get deployment steps
        steps_query = "SELECT * FROM deployment_steps WHERE change_request_id = :id ORDER BY step_number"
        deployment_steps = await database.fetch_all(steps_query, {"id": change_request_id})
        
        # Get rollback steps
        rollback_query = "SELECT * FROM rollback_steps WHERE change_request_id = :id ORDER BY step_number"
        rollback_steps = await database.fetch_all(rollback_query, {"id": change_request_id})
        
        # Get approval workflow
        approval_query = """
            SELECT * FROM approval_workflow 
            WHERE change_request_id = :id 
            ORDER BY order_index
        """
        approval_workflow = await database.fetch_all(approval_query, {"id": change_request_id})
        
        # Get monitoring metrics
        metrics_query = "SELECT * FROM change_monitoring_metrics WHERE change_request_id = :id ORDER BY metric_name"
        monitoring_metrics = await database.fetch_all(metrics_query, {"id": change_request_id})
        
        return ChangeRequestDetailResponse(
            **request,
            affected_systems=[AffectedSystem(**system) for system in systems],
            dependencies=[ChangeDependency(**dep) for dep in dependencies],
            deployment_steps=[DeploymentStep(**step) for step in deployment_steps],
            rollback_steps=[RollbackStep(**step) for step in rollback_steps],
            approval_workflow=[ApprovalWorkflow(**approval) for approval in approval_workflow],
            monitoring_metrics=[MonitoringMetric(**metric) for metric in monitoring_metrics]
        )
    
    @staticmethod
    async def update_change_request(
        change_id: str,
        change_update: ChangeRequestUpdate
    ) -> ChangeRequestResponse:
        """Update a change request"""
        async with database.transaction():
            # Get current request
            current = await ChangeService.get_change_request_by_id(change_id)
            if not current:
                raise ValueError("Change request not found")
            
            # Build update query
            update_fields = []
            params = {"id": current.id}
            
            if change_update.title is not None:
                update_fields.append("title = :title")
                params["title"] = change_update.title
            
            if change_update.description is not None:
                update_fields.append("description = :description")
                params["description"] = change_update.description
            
            if change_update.change_type is not None:
                update_fields.append("change_type = :change_type")
                params["change_type"] = change_update.change_type.value
            
            if change_update.change_category is not None:
                update_fields.append("change_category = :change_category")
                params["change_category"] = change_update.change_category.value
            
            if change_update.risk_level is not None:
                update_fields.append("risk_level = :risk_level")
                params["risk_level"] = change_update.risk_level.value
            
            if change_update.priority_level is not None:
                update_fields.append("priority_level = :priority_level")
                params["priority_level"] = change_update.priority_level.value
            
            if change_update.target_deployment_date is not None:
                update_fields.append("target_deployment_date = :target_deployment_date")
                params["target_deployment_date"] = change_update.target_deployment_date
            
            if change_update.estimated_duration_minutes is not None:
                update_fields.append("estimated_duration_minutes = :estimated_duration_minutes")
                params["estimated_duration_minutes"] = change_update.estimated_duration_minutes
            
            if change_update.rollback_duration_minutes is not None:
                update_fields.append("rollback_duration_minutes = :rollback_duration_minutes")
                params["rollback_duration_minutes"] = change_update.rollback_duration_minutes
            
            if change_update.business_justification is not None:
                update_fields.append("business_justification = :business_justification")
                params["business_justification"] = change_update.business_justification
            
            if change_update.implementation_notes is not None:
                update_fields.append("implementation_notes = :implementation_notes")
                params["implementation_notes"] = change_update.implementation_notes
            
            if change_update.testing_strategy is not None:
                update_fields.append("testing_strategy = :testing_strategy")
                params["testing_strategy"] = change_update.testing_strategy
            
            if change_update.validation_criteria is not None:
                update_fields.append("validation_criteria = :validation_criteria")
                params["validation_criteria"] = change_update.validation_criteria
            
            if change_update.monitoring_plan is not None:
                update_fields.append("monitoring_plan = :monitoring_plan")
                params["monitoring_plan"] = change_update.monitoring_plan
            
            if change_update.impact_assessment_score is not None:
                update_fields.append("impact_assessment_score = :impact_assessment_score")
                params["impact_assessment_score"] = change_update.impact_assessment_score
            
            if update_fields:
                query = f"""
                    UPDATE change_requests
                    SET {', '.join(update_fields)}
                    WHERE id = :id
                    RETURNING *
                """
                updated = await database.fetch_one(query, params)
                return ChangeRequestResponse(**updated)
            
            # If no fields to update, just return current
            return current
    
    @staticmethod
    async def submit_change_request(change_id: str) -> ChangeRequestResponse:
        """Submit a change request for review"""
        async with database.transaction():
            # Update status to SUBMITTED
            query = """
                UPDATE change_requests
                SET status = 'SUBMITTED'
                WHERE change_id = :change_id AND status = 'DRAFT'
                RETURNING *
            """
            updated = await database.fetch_one(query, {"change_id": change_id})
            
            if not updated:
                raise ValueError("Change request not found or not in DRAFT status")
            
            return ChangeRequestResponse(**updated)
    
    @staticmethod
    async def approve_change_request(
        change_id: str,
        approver_id: UUID,
        approver_name: str,
        approver_email: str,
        approver_role: str,
        comments: Optional[str] = None
    ) -> ChangeRequestResponse:
        """Approve a change request"""
        async with database.transaction():
            # Get the change request
            change = await ChangeService.get_change_request_by_id(change_id)
            if not change:
                raise ValueError("Change request not found")
            
            # Find the approval workflow entry for this approver
            workflow_query = """
                SELECT * FROM approval_workflow
                WHERE change_request_id = :change_request_id
                AND approver_role = :approver_role
                AND status = 'PENDING'
                ORDER BY order_index
                LIMIT 1
            """
            workflow = await database.fetch_one(workflow_query, {
                "change_request_id": change.id,
                "approver_role": approver_role
            })
            
            if not workflow:
                raise ValueError("No pending approval found for this role")
            
            # Update the approval workflow
            update_workflow_query = """
                UPDATE approval_workflow
                SET status = 'APPROVED',
                    approver_id = :approver_id,
                    approver_name = :approver_name,
                    approver_email = :approver_email,
                    comments = :comments,
                    approved_at = CURRENT_TIMESTAMP
                WHERE id = :id
                RETURNING *
            """
            updated_workflow = await database.fetch_one(update_workflow_query, {
                "id": workflow["id"],
                "approver_id": approver_id,
                "approver_name": approver_name,
                "approver_email": approver_email,
                "comments": comments
            })
            
            # Check if all approvals are complete
            pending_query = """
                SELECT COUNT(*) FROM approval_workflow
                WHERE change_request_id = :change_request_id
                AND status = 'PENDING'
            """
            pending_count = await database.fetch_val(pending_query, {"change_request_id": change.id})
            
            if pending_count == 0:
                # All approvals complete, update change request status
                update_change_query = """
                    UPDATE change_requests
                    SET status = 'APPROVED'
                    WHERE id = :id
                    RETURNING *
                """
                updated_change = await database.fetch_one(update_change_query, {"id": change.id})
                return ChangeRequestResponse(**updated_change)
            else:
                # Still pending approvals, update to UNDER_REVIEW if not already
                update_change_query = """
                    UPDATE change_requests
                    SET status = 'UNDER_REVIEW'
                    WHERE id = :id AND status = 'SUBMITTED'
                    RETURNING *
                """
                updated_change = await database.fetch_one(update_change_query, {"id": change.id})
                return ChangeRequestResponse(**updated_change) if updated_change else change
    
    @staticmethod
    async def reject_change_request(
        change_id: str,
        rejecter_id: UUID,
        rejecter_name: str,
        rejecter_email: str,
        rejecter_role: str,
        comments: Optional[str] = None
    ) -> ChangeRequestResponse:
        """Reject a change request"""
        async with database.transaction():
            # Get the change request
            change = await ChangeService.get_change_request_by_id(change_id)
            if not change:
                raise ValueError("Change request not found")
            
            # Find the approval workflow entry for this rejecter
            workflow_query = """
                SELECT * FROM approval_workflow
                WHERE change_request_id = :change_request_id
                AND approver_role = :approver_role
                AND status = 'PENDING'
                ORDER BY order_index
                LIMIT 1
            """
            workflow = await database.fetch_one(workflow_query, {
                "change_request_id": change.id,
                "approver_role": rejecter_role
            })
            
            if not workflow:
                raise ValueError("No pending approval found for this role")
            
            # Update the approval workflow
            update_workflow_query = """
                UPDATE approval_workflow
                SET status = 'REJECTED',
                    approver_id = :approver_id,
                    approver_name = :approver_name,
                    approver_email = :approver_email,
                    comments = :comments,
                    approved_at = CURRENT_TIMESTAMP
                WHERE id = :id
                RETURNING *
            """
            await database.fetch_one(update_workflow_query, {
                "id": workflow["id"],
                "approver_id": rejecter_id,
                "approver_name": rejecter_name,
                "approver_email": rejecter_email,
                "comments": comments
            })
            
            # Update change request status to CANCELLED
            update_change_query = """
                UPDATE change_requests
                SET status = 'CANCELLED',
                    cancelled_reason = :reason
                WHERE id = :id
                RETURNING *
            """
            updated_change = await database.fetch_one(update_change_query, {
                "id": change.id,
                "reason": comments or "Rejected during approval process"
            })
            
            return ChangeRequestResponse(**updated_change)
    
    @staticmethod
    async def schedule_change_request(
        change_id: str,
        scheduled_window_start: datetime,
        scheduled_window_end: datetime,
        notes: Optional[str] = None
    ) -> ChangeRequestResponse:
        """Schedule a change request for deployment"""
        async with database.transaction():
            # Update change request
            query = """
                UPDATE change_requests
                SET 
                    status = 'SCHEDULED',
                    scheduled_window_start = :scheduled_window_start,
                    scheduled_window_end = :scheduled_window_end
                WHERE change_id = :change_id AND status = 'APPROVED'
                RETURNING *
            """
            updated = await database.fetch_one(query, {
                "change_id": change_id,
                "scheduled_window_start": scheduled_window_start,
                "scheduled_window_end": scheduled_window_end
            })
            
            if not updated:
                raise ValueError("Change request not found or not in APPROVED status")
            
            # Add to change calendar
            calendar_query = """
                INSERT INTO change_calendar (
                    id, change_request_id, title, description, 
                    start_time, end_time, created_by_id, created_by_name
                ) VALUES (
                    :id, :change_request_id, :title, :description,
                    :start_time, :end_time, :created_by_id, :created_by_name
                )
            """
            await database.execute(calendar_query, {
                "id": uuid4(),
                "change_request_id": updated["id"],
                "title": f"Deployment: {updated['title']}",
                "description": notes or f"Scheduled deployment for {updated['change_id']}",
                "start_time": scheduled_window_start,
                "end_time": scheduled_window_end,
                "created_by_id": updated["requester_id"],
                "created_by_name": updated["requester_name"]
            })
            
            return ChangeRequestResponse(**updated)
    
    @staticmethod
    async def check_scheduling_conflicts(
        change_id: str,
        start_time: datetime,
        end_time: datetime
    ) -> List[Dict[str, Any]]:
        """Check for scheduling conflicts"""
        query = """
            SELECT c.change_id, c.title, cc.start_time, cc.end_time
            FROM change_requests c
            JOIN change_calendar cc ON c.id = cc.change_request_id
            WHERE cc.start_time < :end_time
            AND cc.end_time > :start_time
            AND c.change_id != :change_id
            AND c.status = 'SCHEDULED'
        """
        conflicts = await database.fetch_all(query, {
            "start_time": start_time,
            "end_time": end_time,
            "change_id": change_id
        })
        
        return [dict(conflict) for conflict in conflicts]
    
    @staticmethod
    async def deploy_change_request(
        change_id: str,
        deployed_by_id: UUID,
        deployed_by_name: str,
        notes: Optional[str] = None
    ) -> ChangeRequestResponse:
        """Execute deployment of a change request"""
        async with database.transaction():
            # Update change request status
            query = """
                UPDATE change_requests
                SET 
                    status = 'IN_PROGRESS',
                    actual_deployment_date = CURRENT_TIMESTAMP
                WHERE change_id = :change_id AND status = 'SCHEDULED'
                RETURNING *
            """
            updated = await database.fetch_one(query, {"change_id": change_id})
            
            if not updated:
                raise ValueError("Change request not found or not in SCHEDULED status")
            
            # Create deployment history entry
            history_query = """
                INSERT INTO deployment_history (
                    id, change_request_id, deployment_attempt, status,
                    started_at, deployed_by_id, deployed_by_name, notes
                ) VALUES (
                    :id, :change_request_id, :deployment_attempt, :status,
                    CURRENT_TIMESTAMP, :deployed_by_id, :deployed_by_name, :notes
                )
            """
            await database.execute(history_query, {
                "id": uuid4(),
                "change_request_id": updated["id"],
                "deployment_attempt": 1,  # Increment this in production
                "status": "STARTED",
                "deployed_by_id": deployed_by_id,
                "deployed_by_name": deployed_by_name,
                "notes": notes
            })
            
            return ChangeRequestResponse(**updated)
    
    @staticmethod
    async def rollback_change_request(
        change_id: str,
        initiated_by_id: UUID,
        initiated_by_name: str,
        reason: str,
        notes: Optional[str] = None
    ) -> ChangeRequestResponse:
        """Initiate rollback of a change request"""
        async with database.transaction():
            # Update change request status
            query = """
                UPDATE change_requests
                SET 
                    status = 'ROLLBACK_INITIATED',
                    rolled_back_reason = :reason
                WHERE change_id = :change_id
                AND status IN ('DEPLOYED', 'FAILED')
                RETURNING *
            """
            updated = await database.fetch_one(query, {
                "change_id": change_id,
                "reason": reason
            })
            
            if not updated:
                raise ValueError("Change request not found or not in rollbackable status")
            
            # Create deployment history entry for rollback
            history_query = """
                INSERT INTO deployment_history (
                    id, change_request_id, deployment_attempt, status,
                    started_at, deployed_by_id, deployed_by_name, notes
                ) VALUES (
                    :id, :change_request_id, :deployment_attempt, :status,
                    CURRENT_TIMESTAMP, :deployed_by_id, :deployed_by_name, :notes
                )
            """
            await database.execute(history_query, {
                "id": uuid4(),
                "change_request_id": updated["id"],
                "deployment_attempt": 1,  # Increment this in production
                "status": "ROLLBACK_INITIATED",
                "deployed_by_id": initiated_by_id,
                "deployed_by_name": initiated_by_name,
                "notes": notes or f"Rollback initiated: {reason}"
            })
            
            return ChangeRequestResponse(**updated)
    
    @staticmethod
    async def cancel_change_request(
        change_id: str,
        reason: str,
        cancelled_by_id: UUID,
        cancelled_by_name: str
    ) -> ChangeRequestResponse:
        """Cancel a change request"""
        async with database.transaction():
            query = """
                UPDATE change_requests
                SET 
                    status = 'CANCELLED',
                    cancelled_reason = :reason
                WHERE change_id = :change_id
                AND status IN ('DRAFT', 'SUBMITTED', 'UNDER_REVIEW', 'APPROVED', 'SCHEDULED')
                RETURNING *
            """
            updated = await database.fetch_one(query, {
                "change_id": change_id,
                "reason": reason
            })
            
            if not updated:
                raise ValueError("Change request not found or not in cancellable status")
            
            return ChangeRequestResponse(**updated)
    
    @staticmethod
    async def add_comment(
        change_id: str,
        author_id: UUID,
        author_name: str,
        author_email: str,
        content: str
    ) -> ChangeComment:
        """Add a comment to a change request"""
        # Get change request
        change = await ChangeService.get_change_request_by_id(change_id)
        if not change:
            raise ValueError("Change request not found")
        
        query = """
            INSERT INTO change_comments (
                id, change_request_id, author_id, author_name, 
                author_email, content
            ) VALUES (
                :id, :change_request_id, :author_id, :author_name,
                :author_email, :content
            ) RETURNING *
        """
        
        comment = await database.fetch_one(query, {
            "id": uuid4(),
            "change_request_id": change.id,
            "author_id": author_id,
            "author_name": author_name,
            "author_email": author_email,
            "content": content
        })
        
        return ChangeComment(**comment)
    
    @staticmethod
    async def add_attachment(
        change_id: str,
        attachment_request: 'AttachmentRequest',
        uploaded_by_id: UUID,
        uploaded_by_name: str
    ) -> ChangeAttachment:
        """Add an attachment to a change request"""
        # Get change request
        change = await ChangeService.get_change_request_by_id(change_id)
        if not change:
            raise ValueError("Change request not found")
        
        query = """
            INSERT INTO change_attachments (
                id, change_request_id, file_name, file_type,
                file_size_bytes, storage_path, storage_type,
                uploaded_by_id, uploaded_by_name, attachment_type
            ) VALUES (
                :id, :change_request_id, :file_name, :file_type,
                :file_size_bytes, :storage_path, :storage_type,
                :uploaded_by_id, :uploaded_by_name, :attachment_type
            ) RETURNING *
        """
        
        attachment = await database.fetch_one(query, {
            "id": uuid4(),
            "change_request_id": change.id,
            "file_name": attachment_request.file_name,
            "file_type": attachment_request.file_type,
            "file_size_bytes": attachment_request.file_size_bytes,
            "storage_path": attachment_request.storage_path,
            "storage_type": attachment_request.storage_type,
            "uploaded_by_id": uploaded_by_id,
            "uploaded_by_name": uploaded_by_name,
            "attachment_type": attachment_request.attachment_type
        })
        
        return ChangeAttachment(**attachment)
