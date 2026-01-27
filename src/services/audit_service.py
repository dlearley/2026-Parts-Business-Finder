from typing import List, Optional
from uuid import UUID
from datetime import datetime

from src.models.change_request import AuditTrailEntry


class AuditService:
    """Service for managing audit trail entries"""
    
    @staticmethod
    async def create_audit_entry(
        change_request_id: UUID,
        action_type: str,
        action_details: dict,
        performed_by_id: Optional[UUID] = None,
        performed_by_name: Optional[str] = None,
        performed_by_email: Optional[str] = None,
        ip_address: Optional[str] = None,
        user_agent: Optional[str] = None
    ):
        """Create an audit trail entry"""
        from src.database.db import database
        
        query = """
            INSERT INTO change_audit_trail (
                id, change_request_id, action_type, action_details,
                performed_by_id, performed_by_name, performed_by_email,
                ip_address, user_agent
            ) VALUES (
                :id, :change_request_id, :action_type, :action_details,
                :performed_by_id, :performed_by_name, :performed_by_email,
                :ip_address, :user_agent
            )
        """
        
        await database.execute(query, {
            "id": UUID(int=0),  # Will be replaced with actual UUID
            "change_request_id": change_request_id,
            "action_type": action_type,
            "action_details": action_details,
            "performed_by_id": performed_by_id,
            "performed_by_name": performed_by_name,
            "performed_by_email": performed_by_email,
            "ip_address": ip_address,
            "user_agent": user_agent
        })
    
    @staticmethod
    async def get_audit_trail(
        change_request_id: UUID,
        limit: int = 100
    ) -> List[AuditTrailEntry]:
        """Get audit trail for a change request"""
        from src.database.db import database
        
        query = """
            SELECT * FROM change_audit_trail
            WHERE change_request_id = :change_request_id
            ORDER BY performed_at DESC
            LIMIT :limit
        """
        
        results = await database.fetch_all(query, {
            "change_request_id": change_request_id,
            "limit": limit
        })
        
        return [AuditTrailEntry(**result) for result in results]
    
    @staticmethod
    async def get_audit_trail_by_date_range(
        start_date: datetime,
        end_date: datetime,
        change_type: Optional[str] = None,
        risk_level: Optional[str] = None,
        limit: int = 1000
    ) -> List[AuditTrailEntry]:
        """Get audit trail entries by date range"""
        from src.database.db import database
        
        params = {
            "start_date": start_date,
            "end_date": end_date,
            "limit": limit
        }
        
        where_clauses = ["at.performed_at BETWEEN :start_date AND :end_date"]
        
        if change_type:
            where_clauses.append("cr.change_type = :change_type")
            params["change_type"] = change_type
        
        if risk_level:
            where_clauses.append("cr.risk_level = :risk_level")
            params["risk_level"] = risk_level
        
        where_clause = "AND " + " AND ".join(where_clauses) if where_clauses else ""
        
        query = f"""
            SELECT at.* FROM change_audit_trail at
            JOIN change_requests cr ON at.change_request_id = cr.id
            WHERE {where_clause[4:]}  -- Remove the leading "AND "
            ORDER BY at.performed_at DESC
            LIMIT :limit
        """
        
        results = await database.fetch_all(query, params)
        
        return [AuditTrailEntry(**result) for result in results]
