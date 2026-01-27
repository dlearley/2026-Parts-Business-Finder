import httpx
from typing import List, Optional
from uuid import UUID
from datetime import datetime

from src.models.change_request import ChangeStatus


class NotificationService:
    """Service for sending notifications about change requests"""
    
    @staticmethod
    async def notify_change_created(
        change_request_id: UUID,
        change_id: str,
        title: str
    ):
        """Notify stakeholders when a change request is created"""
        message = f"📝 New Change Request Created: {change_id} - {title}"
        
        # In production, this would:
        # 1. Query the database for stakeholders
        # 2. Send Slack notifications
        # 3. Send email notifications
        # 4. Update status page if needed
        
        print(f"[NOTIFICATION] {message}")
        
        # Log notification
        await NotificationService._log_notification(
            change_request_id=change_request_id,
            notification_type="SLACK",
            recipient_type="TEAM",
            recipient_name="engineering",
            subject=f"New Change Request: {change_id}",
            message=message
        )
    
    @staticmethod
    async def notify_change_submitted(
        change_request_id: UUID,
        change_id: str,
        title: str
    ):
        """Notify approvers when a change request is submitted"""
        message = f"📤 Change Request Submitted for Review: {change_id} - {title}"
        
        print(f"[NOTIFICATION] {message}")
        
        # Log notification
        await NotificationService._log_notification(
            change_request_id=change_request_id,
            notification_type="EMAIL",
            recipient_type="ROLE",
            recipient_name="approvers",
            subject=f"Change Request Review Needed: {change_id}",
            message=message
        )
    
    @staticmethod
    async def notify_change_approved(
        change_request_id: UUID,
        change_id: str,
        title: str,
        approver_name: str
    ):
        """Notify requester when a change request is approved"""
        message = f"✅ Change Request Approved: {change_id} - {title} (by {approver_name})"
        
        print(f"[NOTIFICATION] {message}")
        
        # Log notification
        await NotificationService._log_notification(
            change_request_id=change_request_id,
            notification_type="SLACK",
            recipient_type="USER",
            recipient_name="requester",
            subject=f"Change Request Approved: {change_id}",
            message=message
        )
    
    @staticmethod
    async def notify_change_rejected(
        change_request_id: UUID,
        change_id: str,
        title: str,
        rejecter_name: str,
        reason: str
    ):
        """Notify requester when a change request is rejected"""
        message = f"❌ Change Request Rejected: {change_id} - {title} (by {rejecter_name})"
        if reason:
            message += f"\nReason: {reason}"
        
        print(f"[NOTIFICATION] {message}")
        
        # Log notification
        await NotificationService._log_notification(
            change_request_id=change_request_id,
            notification_type="EMAIL",
            recipient_type="USER",
            recipient_name="requester",
            subject=f"Change Request Rejected: {change_id}",
            message=message
        )
    
    @staticmethod
    async def notify_change_scheduled(
        change_request_id: UUID,
        change_id: str,
        title: str,
        window_start: datetime,
        window_end: datetime
    ):
        """Notify stakeholders when a change request is scheduled"""
        message = f"📅 Change Request Scheduled: {change_id} - {title}"
        message += f"\nWindow: {window_start.isoformat()} to {window_end.isoformat()}"
        
        print(f"[NOTIFICATION] {message}")
        
        # Log notification
        await NotificationService._log_notification(
            change_request_id=change_request_id,
            notification_type="SLACK",
            recipient_type="CHANNEL",
            recipient_name="deployments",
            subject=f"Change Scheduled: {change_id}",
            message=message
        )
    
    @staticmethod
    async def notify_change_deployed(
        change_request_id: UUID,
        change_id: str,
        title: str,
        deployed_by: str
    ):
        """Notify stakeholders when a change request is deployed"""
        message = f"🚀 Change Request Deployed: {change_id} - {title} (by {deployed_by})"
        
        print(f"[NOTIFICATION] {message}")
        
        # Log notification
        await NotificationService._log_notification(
            change_request_id=change_request_id,
            notification_type="SLACK",
            recipient_type="CHANNEL",
            recipient_name="deployments",
            subject=f"Change Deployed: {change_id}",
            message=message
        )
    
    @staticmethod
    async def notify_rollback_initiated(
        change_request_id: UUID,
        change_id: str,
        title: str,
        initiated_by: str,
        reason: str
    ):
        """Notify stakeholders when a rollback is initiated"""
        message = f"🔙 Rollback Initiated: {change_id} - {title} (by {initiated_by})"
        message += f"\nReason: {reason}"
        
        print(f"[NOTIFICATION] {message}")
        
        # Log notification
        await NotificationService._log_notification(
            change_request_id=change_request_id,
            notification_type="SLACK",
            recipient_type="CHANNEL",
            recipient_name="incidents",
            subject=f"Rollback Initiated: {change_id}",
            message=message
        )
    
    @staticmethod
    async def notify_change_cancelled(
        change_request_id: UUID,
        change_id: str,
        title: str,
        cancelled_by: str,
        reason: str
    ):
        """Notify stakeholders when a change request is cancelled"""
        message = f"🚫 Change Request Cancelled: {change_id} - {title} (by {cancelled_by})"
        message += f"\nReason: {reason}"
        
        print(f"[NOTIFICATION] {message}")
        
        # Log notification
        await NotificationService._log_notification(
            change_request_id=change_request_id,
            notification_type="EMAIL",
            recipient_type="TEAM",
            recipient_name="engineering",
            subject=f"Change Cancelled: {change_id}",
            message=message
        )
    
    @staticmethod
    async def _log_notification(
        change_request_id: UUID,
        notification_type: str,
        recipient_type: str,
        recipient_name: str,
        subject: str,
        message: str,
        status: str = "SENT"
    ):
        """Log a notification in the database"""
        from src.database.db import database
        
        query = """
            INSERT INTO change_notifications (
                id, change_request_id, notification_type, 
                recipient_type, recipient_name, subject, message, status, sent_at
            ) VALUES (
                :id, :change_request_id, :notification_type,
                :recipient_type, :recipient_name, :subject, :message, :status, CURRENT_TIMESTAMP
            )
        """
        
        await database.execute(query, {
            "id": str(UUID(int=0)),  # Will be replaced with actual UUID
            "change_request_id": change_request_id,
            "notification_type": notification_type,
            "recipient_type": recipient_type,
            "recipient_name": recipient_name,
            "subject": subject,
            "message": message,
            "status": status
        })
