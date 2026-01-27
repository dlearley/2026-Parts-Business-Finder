from fastapi import APIRouter, Depends, HTTPException, status, Query
from typing import List, Optional
from uuid import UUID
from datetime import datetime
from pydantic import parse_obj_as

from src.models.change_request import (
    ChangeRequestCreate,
    ChangeRequestUpdate,
    ChangeRequestResponse,
    ChangeRequestDetailResponse,
    ChangeRequestListResponse,
    ApprovalRequest,
    ScheduleRequest,
    DeployRequest,
    RollbackRequest,
    CommentRequest,
    AttachmentRequest,
    ChangeStatus,
    ApprovalStatus
)
from src.services.change_service import ChangeService
from src.services.notification_service import NotificationService
from src.services.audit_service import AuditService


router = APIRouter(prefix="/api/changes", tags=["Change Management"])


@router.post("", response_model=ChangeRequestResponse, status_code=status.HTTP_201_CREATED)
async def create_change_request(
    change_request: ChangeRequestCreate,
    current_user: dict = Depends(lambda: {"id": UUID("12345678-1234-5678-1234-567812345678"), "name": "Test User", "email": "test@example.com", "team": "Engineering"})
):
    """Create a new change request"""
    try:
        # Generate change ID
        change_id = ChangeService.generate_change_id()
        
        # Create the change request
        created_request = await ChangeService.create_change_request(
            change_request=change_request,
            requester_id=current_user["id"],
            requester_name=current_user["name"],
            requester_email=current_user["email"],
            requester_team=current_user.get("team"),
            change_id=change_id
        )
        
        # Create audit trail entry
        await AuditService.create_audit_entry(
            change_request_id=created_request.id,
            action_type="CHANGE_CREATED",
            action_details={"status": "DRAFT"},
            performed_by_id=current_user["id"],
            performed_by_name=current_user["name"],
            performed_by_email=current_user["email"]
        )
        
        # Send notification
        await NotificationService.notify_change_created(
            change_request_id=created_request.id,
            change_id=change_id,
            title=created_request.title
        )
        
        return created_request
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Failed to create change request: {str(e)}"
        )


@router.get("", response_model=ChangeRequestListResponse)
async def list_change_requests(
    status: Optional[List[ChangeStatus]] = Query(None),
    change_type: Optional[str] = None,
    risk_level: Optional[str] = None,
    requester_id: Optional[UUID] = None,
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    search: Optional[str] = None
):
    """List change requests with filtering"""
    try:
        status_enums = parse_obj_as(List[ChangeStatus], status) if status else None
        
        result = await ChangeService.list_change_requests(
            status=status_enums,
            change_type=change_type,
            risk_level=risk_level,
            requester_id=requester_id,
            page=page,
            page_size=page_size,
            search=search
        )
        
        return result
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Failed to list change requests: {str(e)}"
        )


@router.get("/{change_id}", response_model=ChangeRequestDetailResponse)
async def get_change_request_detail(change_id: str):
    """Get detailed information about a change request"""
    try:
        change_request = await ChangeService.get_change_request_by_id(change_id)
        if not change_request:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Change request not found"
            )
        
        detail = await ChangeService.get_change_request_detail(change_request.id)
        return detail
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Failed to get change request detail: {str(e)}"
        )


@router.patch("/{change_id}", response_model=ChangeRequestResponse)
async def update_change_request(
    change_id: str,
    change_update: ChangeRequestUpdate,
    current_user: dict = Depends(lambda: {"id": UUID("12345678-1234-5678-1234-567812345678"), "name": "Test User", "email": "test@example.com"})
):
    """Update a change request"""
    try:
        change_request = await ChangeService.get_change_request_by_id(change_id)
        if not change_request:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Change request not found"
            )
        
        # Check if change is in editable state
        if change_request.status not in [ChangeStatus.DRAFT, ChangeStatus.SUBMITTED]:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Change request in status {change_request.status} cannot be updated"
            )
        
        updated_request = await ChangeService.update_change_request(
            change_id=change_id,
            change_update=change_update
        )
        
        # Create audit trail entry
        await AuditService.create_audit_entry(
            change_request_id=updated_request.id,
            action_type="CHANGE_UPDATED",
            action_details={"fields_updated": list(change_update.dict(exclude_unset=True).keys())},
            performed_by_id=current_user["id"],
            performed_by_name=current_user["name"],
            performed_by_email=current_user["email"]
        )
        
        return updated_request
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Failed to update change request: {str(e)}"
        )


@router.post("/{change_id}/submit")
async def submit_change_request(
    change_id: str,
    current_user: dict = Depends(lambda: {"id": UUID("12345678-1234-5678-1234-567812345678"), "name": "Test User", "email": "test@example.com"})
):
    """Submit a change request for review"""
    try:
        change_request = await ChangeService.get_change_request_by_id(change_id)
        if not change_request:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Change request not found"
            )
        
        if change_request.status != ChangeStatus.DRAFT:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Change request must be in DRAFT status to submit (current: {change_request.status})"
            )
        
        # Submit the change request
        updated_request = await ChangeService.submit_change_request(change_id)
        
        # Create audit trail entry
        await AuditService.create_audit_entry(
            change_request_id=updated_request.id,
            action_type="CHANGE_SUBMITTED",
            action_details={"from_status": "DRAFT", "to_status": "SUBMITTED"},
            performed_by_id=current_user["id"],
            performed_by_name=current_user["name"],
            performed_by_email=current_user["email"]
        )
        
        # Send notification
        await NotificationService.notify_change_submitted(
            change_request_id=updated_request.id,
            change_id=updated_request.change_id,
            title=updated_request.title
        )
        
        return {"message": "Change request submitted successfully", "status": updated_request.status}
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Failed to submit change request: {str(e)}"
        )


@router.post("/{change_id}/approve")
async def approve_change_request(
    change_id: str,
    approval_request: ApprovalRequest,
    current_user: dict = Depends(lambda: {"id": UUID("12345678-1234-5678-1234-567812345678"), "name": "Test User", "email": "test@example.com", "role": "TECH_LEAD"})
):
    """Approve a change request"""
    try:
        change_request = await ChangeService.get_change_request_by_id(change_id)
        if not change_request:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Change request not found"
            )
        
        if change_request.status not in [ChangeStatus.SUBMITTED, ChangeStatus.UNDER_REVIEW]:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Change request must be in SUBMITTED or UNDER_REVIEW status to approve (current: {change_request.status})"
            )
        
        # Approve the change request
        updated_request = await ChangeService.approve_change_request(
            change_id=change_id,
            approver_id=current_user["id"],
            approver_name=current_user["name"],
            approver_email=current_user["email"],
            approver_role=current_user["role"],
            comments=approval_request.comments
        )
        
        # Create audit trail entry
        await AuditService.create_audit_entry(
            change_request_id=updated_request.id,
            action_type="CHANGE_APPROVED",
            action_details={"approver": current_user["name"], "role": current_user["role"]},
            performed_by_id=current_user["id"],
            performed_by_name=current_user["name"],
            performed_by_email=current_user["email"]
        )
        
        # Send notification
        await NotificationService.notify_change_approved(
            change_request_id=updated_request.id,
            change_id=updated_request.change_id,
            title=updated_request.title,
            approver_name=current_user["name"]
        )
        
        return {"message": "Change request approved successfully", "status": updated_request.status}
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Failed to approve change request: {str(e)}"
        )


@router.post("/{change_id}/reject")
async def reject_change_request(
    change_id: str,
    rejection_request: ApprovalRequest,
    current_user: dict = Depends(lambda: {"id": UUID("12345678-1234-5678-1234-567812345678"), "name": "Test User", "email": "test@example.com", "role": "TECH_LEAD"})
):
    """Reject a change request"""
    try:
        change_request = await ChangeService.get_change_request_by_id(change_id)
        if not change_request:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Change request not found"
            )
        
        if change_request.status not in [ChangeStatus.SUBMITTED, ChangeStatus.UNDER_REVIEW]:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Change request must be in SUBMITTED or UNDER_REVIEW status to reject (current: {change_request.status})"
            )
        
        # Reject the change request
        updated_request = await ChangeService.reject_change_request(
            change_id=change_id,
            rejecter_id=current_user["id"],
            rejecter_name=current_user["name"],
            rejecter_email=current_user["email"],
            rejecter_role=current_user["role"],
            comments=rejection_request.comments
        )
        
        # Create audit trail entry
        await AuditService.create_audit_entry(
            change_request_id=updated_request.id,
            action_type="CHANGE_REJECTED",
            action_details={"rejecter": current_user["name"], "role": current_user["role"], "reason": rejection_request.comments},
            performed_by_id=current_user["id"],
            performed_by_name=current_user["name"],
            performed_by_email=current_user["email"]
        )
        
        # Send notification
        await NotificationService.notify_change_rejected(
            change_request_id=updated_request.id,
            change_id=updated_request.change_id,
            title=updated_request.title,
            rejecter_name=current_user["name"],
            reason=rejection_request.comments or ""
        )
        
        return {"message": "Change request rejected successfully", "status": updated_request.status}
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Failed to reject change request: {str(e)}"
        )


@router.post("/{change_id}/schedule")
async def schedule_change_request(
    change_id: str,
    schedule_request: ScheduleRequest,
    current_user: dict = Depends(lambda: {"id": UUID("12345678-1234-5678-1234-567812345678"), "name": "Test User", "email": "test@example.com"})
):
    """Schedule a change request for deployment"""
    try:
        change_request = await ChangeService.get_change_request_by_id(change_id)
        if not change_request:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Change request not found"
            )
        
        if change_request.status != ChangeStatus.APPROVED:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Change request must be in APPROVED status to schedule (current: {change_request.status})"
            )
        
        # Check for scheduling conflicts
        conflicts = await ChangeService.check_scheduling_conflicts(
            change_id=change_id,
            start_time=schedule_request.scheduled_window_start,
            end_time=schedule_request.scheduled_window_end
        )
        
        if conflicts:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Scheduling conflict detected with {len(conflicts)} existing changes"
            )
        
        # Schedule the change request
        updated_request = await ChangeService.schedule_change_request(
            change_id=change_id,
            scheduled_window_start=schedule_request.scheduled_window_start,
            scheduled_window_end=schedule_request.scheduled_window_end,
            notes=schedule_request.notes
        )
        
        # Create audit trail entry
        await AuditService.create_audit_entry(
            change_request_id=updated_request.id,
            action_type="CHANGE_SCHEDULED",
            action_details={
                "window_start": schedule_request.scheduled_window_start.isoformat(),
                "window_end": schedule_request.scheduled_window_end.isoformat()
            },
            performed_by_id=current_user["id"],
            performed_by_name=current_user["name"],
            performed_by_email=current_user["email"]
        )
        
        # Send notification
        await NotificationService.notify_change_scheduled(
            change_request_id=updated_request.id,
            change_id=updated_request.change_id,
            title=updated_request.title,
            window_start=schedule_request.scheduled_window_start,
            window_end=schedule_request.scheduled_window_end
        )
        
        return {"message": "Change request scheduled successfully", "status": updated_request.status}
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Failed to schedule change request: {str(e)}"
        )


@router.post("/{change_id}/deploy")
async def deploy_change_request(
    change_id: str,
    deploy_request: DeployRequest,
    current_user: dict = Depends(lambda: {"id": UUID("12345678-1234-5678-1234-567812345678"), "name": "Test User", "email": "test@example.com"})
):
    """Execute deployment of a change request"""
    try:
        change_request = await ChangeService.get_change_request_by_id(change_id)
        if not change_request:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Change request not found"
            )
        
        if change_request.status != ChangeStatus.SCHEDULED:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Change request must be in SCHEDULED status to deploy (current: {change_request.status})"
            )
        
        # Check if current time is within scheduled window
        now = datetime.utcnow()
        if change_request.scheduled_window_start and change_request.scheduled_window_end:
            if not (change_request.scheduled_window_start <= now <= change_request.scheduled_window_end):
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Current time is outside the scheduled deployment window"
                )
        
        # Deploy the change request
        updated_request = await ChangeService.deploy_change_request(
            change_id=change_id,
            deployed_by_id=deploy_request.deployed_by_id,
            deployed_by_name=deploy_request.deployed_by_name,
            notes=deploy_request.notes
        )
        
        # Create audit trail entry
        await AuditService.create_audit_entry(
            change_request_id=updated_request.id,
            action_type="CHANGE_DEPLOYED",
            action_details={"deployed_by": deploy_request.deployed_by_name},
            performed_by_id=current_user["id"],
            performed_by_name=current_user["name"],
            performed_by_email=current_user["email"]
        )
        
        # Send notification
        await NotificationService.notify_change_deployed(
            change_request_id=updated_request.id,
            change_id=updated_request.change_id,
            title=updated_request.title,
            deployed_by=deploy_request.deployed_by_name
        )
        
        return {"message": "Change request deployment initiated", "status": updated_request.status}
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Failed to deploy change request: {str(e)}"
        )


@router.post("/{change_id}/rollback")
async def rollback_change_request(
    change_id: str,
    rollback_request: RollbackRequest,
    current_user: dict = Depends(lambda: {"id": UUID("12345678-1234-5678-1234-567812345678"), "name": "Test User", "email": "test@example.com"})
):
    """Initiate rollback of a change request"""
    try:
        change_request = await ChangeService.get_change_request_by_id(change_id)
        if not change_request:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Change request not found"
            )
        
        if change_request.status not in [ChangeStatus.DEPLOYED, ChangeStatus.FAILED]:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Change request must be in DEPLOYED or FAILED status to rollback (current: {change_request.status})"
            )
        
        # Rollback the change request
        updated_request = await ChangeService.rollback_change_request(
            change_id=change_id,
            initiated_by_id=rollback_request.initiated_by_id,
            initiated_by_name=rollback_request.initiated_by_name,
            reason=rollback_request.reason,
            notes=rollback_request.notes
        )
        
        # Create audit trail entry
        await AuditService.create_audit_entry(
            change_request_id=updated_request.id,
            action_type="ROLLBACK_INITIATED",
            action_details={"initiated_by": rollback_request.initiated_by_name, "reason": rollback_request.reason},
            performed_by_id=current_user["id"],
            performed_by_name=current_user["name"],
            performed_by_email=current_user["email"]
        )
        
        # Send notification
        await NotificationService.notify_rollback_initiated(
            change_request_id=updated_request.id,
            change_id=updated_request.change_id,
            title=updated_request.title,
            initiated_by=rollback_request.initiated_by_name,
            reason=rollback_request.reason
        )
        
        return {"message": "Rollback initiated successfully", "status": updated_request.status}
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Failed to initiate rollback: {str(e)}"
        )


@router.get("/{change_id}/audit-trail")
async def get_audit_trail(change_id: str):
    """Get audit trail for a change request"""
    try:
        change_request = await ChangeService.get_change_request_by_id(change_id)
        if not change_request:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Change request not found"
            )
        
        audit_trail = await AuditService.get_audit_trail(change_request.id)
        return {"change_id": change_id, "audit_trail": audit_trail}
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Failed to get audit trail: {str(e)}"
        )


@router.post("/{change_id}/comments")
async def add_comment(
    change_id: str,
    comment_request: CommentRequest,
    current_user: dict = Depends(lambda: {"id": UUID("12345678-1234-5678-1234-567812345678"), "name": "Test User", "email": "test@example.com"})
):
    """Add a comment to a change request"""
    try:
        change_request = await ChangeService.get_change_request_by_id(change_id)
        if not change_request:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Change request not found"
            )
        
        comment = await ChangeService.add_comment(
            change_id=change_id,
            author_id=current_user["id"],
            author_name=current_user["name"],
            author_email=current_user["email"],
            content=comment_request.content
        )
        
        # Create audit trail entry
        await AuditService.create_audit_entry(
            change_request_id=change_request.id,
            action_type="COMMENT_ADDED",
            action_details={"comment_id": str(comment.id), "author": current_user["name"]},
            performed_by_id=current_user["id"],
            performed_by_name=current_user["name"],
            performed_by_email=current_user["email"]
        )
        
        return {"message": "Comment added successfully", "comment_id": str(comment.id)}
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Failed to add comment: {str(e)}"
        )


@router.post("/{change_id}/attachments")
async def add_attachment(
    change_id: str,
    attachment_request: AttachmentRequest,
    current_user: dict = Depends(lambda: {"id": UUID("12345678-1234-5678-1234-567812345678"), "name": "Test User", "email": "test@example.com"})
):
    """Add an attachment to a change request"""
    try:
        change_request = await ChangeService.get_change_request_by_id(change_id)
        if not change_request:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Change request not found"
            )
        
        attachment = await ChangeService.add_attachment(
            change_id=change_id,
            attachment_request=attachment_request,
            uploaded_by_id=current_user["id"],
            uploaded_by_name=current_user["name"]
        )
        
        # Create audit trail entry
        await AuditService.create_audit_entry(
            change_request_id=change_request.id,
            action_type="ATTACHMENT_ADDED",
            action_details={"attachment_id": str(attachment.id), "file_name": attachment.file_name},
            performed_by_id=current_user["id"],
            performed_by_name=current_user["name"],
            performed_by_email=current_user["email"]
        )
        
        return {"message": "Attachment added successfully", "attachment_id": str(attachment.id)}
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Failed to add attachment: {str(e)}"
        )


@router.post("/{change_id}/cancel")
async def cancel_change_request(
    change_id: str,
    reason: str,
    current_user: dict = Depends(lambda: {"id": UUID("12345678-1234-5678-1234-567812345678"), "name": "Test User", "email": "test@example.com"})
):
    """Cancel a change request"""
    try:
        change_request = await ChangeService.get_change_request_by_id(change_id)
        if not change_request:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Change request not found"
            )
        
        if change_request.status not in [ChangeStatus.DRAFT, ChangeStatus.SUBMITTED, ChangeStatus.UNDER_REVIEW, ChangeStatus.APPROVED, ChangeStatus.SCHEDULED]:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Change request in status {change_request.status} cannot be cancelled"
            )
        
        # Cancel the change request
        updated_request = await ChangeService.cancel_change_request(
            change_id=change_id,
            reason=reason,
            cancelled_by_id=current_user["id"],
            cancelled_by_name=current_user["name"]
        )
        
        # Create audit trail entry
        await AuditService.create_audit_entry(
            change_request_id=updated_request.id,
            action_type="CHANGE_CANCELLED",
            action_details={"reason": reason},
            performed_by_id=current_user["id"],
            performed_by_name=current_user["name"],
            performed_by_email=current_user["email"]
        )
        
        # Send notification
        await NotificationService.notify_change_cancelled(
            change_request_id=updated_request.id,
            change_id=updated_request.change_id,
            title=updated_request.title,
            cancelled_by=current_user["name"],
            reason=reason
        )
        
        return {"message": "Change request cancelled successfully", "status": updated_request.status}
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Failed to cancel change request: {str(e)}"
        )
