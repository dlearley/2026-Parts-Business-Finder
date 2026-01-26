"""
Incident Database Client
Handles all database operations for incident tracking
"""

from typing import List, Optional
from uuid import UUID
from datetime import datetime
import asyncpg

from backend.models.incident_models import (
    Incident,
    IncidentCreate,
    IncidentUpdate,
    IncidentSummary,
    IncidentEvent,
    IncidentEventCreate,
    ActionItem,
    ActionItemCreate,
    ActionItemUpdate,
    Escalation,
    EscalationCreate,
    Communication,
    CommunicationCreate,
    OnCallSchedule,
    OnCallScheduleCreate,
    SLATarget,
)


class IncidentDatabaseClient:
    """Database client for incident management"""

    def __init__(self, dsn: str):
        self.dsn = dsn
        self.pool = None

    async def connect(self):
        """Create database connection pool"""
        self.pool = await asyncpg.create_pool(self.dsn, min_size=5, max_size=20)

    async def close(self):
        """Close database connection pool"""
        if self.pool:
            await self.pool.close()

    # Incident CRUD operations
    async def create_incident(self, incident: IncidentCreate) -> Incident:
        """Create a new incident"""
        async with self.pool.acquire() as conn:
            query = """
                INSERT INTO incidents (
                    incident_number, title, description, severity, status, incident_type,
                    customers_affected, percentage_affected, regions_affected, services_affected,
                    revenue_impact, created_by, incident_commander_id, technical_lead_id,
                    communications_lead_id
                ) VALUES (
                    $1, $2, $3, $4, $5, $6,
                    $7, $8, $9, $10,
                    $11, $12, $13, $14, $15
                ) RETURNING *
            """
            record = await conn.fetchrow(
                query,
                incident.incident_number,
                incident.title,
                incident.description,
                incident.severity,
                incident.status,
                incident.incident_type,
                incident.customers_affected,
                incident.percentage_affected,
                incident.regions_affected,
                incident.services_affected,
                incident.revenue_impact,
                incident.created_by,
                incident.incident_commander_id,
                incident.technical_lead_id,
                incident.communications_lead_id
            )
            return self._record_to_incident(record)

    async def get_incident(self, incident_id: UUID) -> Optional[Incident]:
        """Get incident by ID"""
        async with self.pool.acquire() as conn:
            query = "SELECT * FROM incidents WHERE id = $1"
            record = await conn.fetchrow(query, incident_id)
            return self._record_to_incident(record) if record else None

    async def get_incident_by_number(self, incident_number: str) -> Optional[Incident]:
        """Get incident by incident number"""
        async with self.pool.acquire() as conn:
            query = "SELECT * FROM incidents WHERE incident_number = $1"
            record = await conn.fetchrow(query, incident_number)
            return self._record_to_incident(record) if record else None

    async def update_incident(self, incident_id: UUID, update: IncidentUpdate) -> Optional[Incident]:
        """Update an incident"""
        async with self.pool.acquire() as conn:
            # Build dynamic update query
            fields = []
            values = []
            param_count = 1

            for field, value in update.dict(exclude_unset=True).items():
                if value is not None:
                    fields.append(f"{field} = ${param_count}")
                    values.append(value)
                    param_count += 1

            if not fields:
                return await self.get_incident(incident_id)

            values.append(incident_id)
            query = f"""
                UPDATE incidents
                SET {', '.join(fields)}
                WHERE id = ${param_count}
                RETURNING *
            """

            record = await conn.fetchrow(query, *values)
            return self._record_to_incident(record) if record else None

    async def list_incidents(
        self,
        severity: Optional[str] = None,
        status: Optional[str] = None,
        incident_type: Optional[str] = None,
        start_date: Optional[datetime] = None,
        end_date: Optional[datetime] = None,
        page: int = 1,
        page_size: int = 20
    ) -> List[IncidentSummary]:
        """List incidents with filtering and pagination"""
        async with self.pool.acquire() as conn:
            conditions = []
            params = []
            param_count = 1

            if severity:
                conditions.append(f"severity = ${param_count}")
                params.append(severity)
                param_count += 1

            if status:
                conditions.append(f"status = ${param_count}")
                params.append(status)
                param_count += 1

            if incident_type:
                conditions.append(f"incident_type = ${param_count}")
                params.append(incident_type)
                param_count += 1

            if start_date:
                conditions.append(f"detected_at >= ${param_count}")
                params.append(start_date)
                param_count += 1

            if end_date:
                conditions.append(f"detected_at <= ${param_count}")
                params.append(end_date)
                param_count += 1

            where_clause = f"WHERE {' AND '.join(conditions)}" if conditions else ""
            offset = (page - 1) * page_size

            query = f"""
                SELECT * FROM incident_summary
                {where_clause}
                ORDER BY detected_at DESC
                LIMIT ${param_count} OFFSET ${param_count + 1}
            """
            params.extend([page_size, offset])

            records = await conn.fetch(query, *params)
            return [self._record_to_incident_summary(r) for r in records]

    async def count_incidents(
        self,
        severity: Optional[str] = None,
        status: Optional[str] = None,
        incident_type: Optional[str] = None
    ) -> int:
        """Count incidents matching filters"""
        async with self.pool.acquire() as conn:
            conditions = []
            params = []
            param_count = 1

            if severity:
                conditions.append(f"severity = ${param_count}")
                params.append(severity)
                param_count += 1

            if status:
                conditions.append(f"status = ${param_count}")
                params.append(status)
                param_count += 1

            if incident_type:
                conditions.append(f"incident_type = ${param_count}")
                params.append(incident_type)
                param_count += 1

            where_clause = f"WHERE {' AND '.join(conditions)}" if conditions else ""

            query = f"SELECT COUNT(*) FROM incidents {where_clause}"
            record = await conn.fetchrow(query, *params)
            return record['count']

    async def get_open_incidents(self) -> List[Incident]:
        """Get all open incidents"""
        async with self.pool.acquire() as conn:
            query = """
                SELECT * FROM incidents
                WHERE status IN ('open', 'investigating', 'mitigating')
                ORDER BY severity, detected_at
            """
            records = await conn.fetch(query)
            return [self._record_to_incident(r) for r in records]

    async def get_incident_sequence(self, year: int) -> int:
        """Get next incident sequence number for a year"""
        async with self.pool.acquire() as conn:
            query = """
                SELECT COALESCE(MAX(CAST(SUBSTRING(incident_number FROM 12 FOR 5) AS INTEGER)), 0)
                FROM incidents
                WHERE incident_number LIKE $1
            """
            record = await conn.fetchrow(query, f"INC-{year}-%")
            return (record['coalesce'] if record['coalesce'] else 0) + 1

    # Incident Events
    async def create_event(self, event: IncidentEventCreate) -> IncidentEvent:
        """Create an incident event"""
        async with self.pool.acquire() as conn:
            query = """
                INSERT INTO incident_events (
                    incident_id, event_type, title, description, event_data, created_by
                ) VALUES ($1, $2, $3, $4, $5, $6)
                RETURNING *
            """
            record = await conn.fetchrow(
                query,
                event.incident_id,
                event.event_type,
                event.title,
                event.description,
                event.event_data,
                event.created_by
            )
            return self._record_to_event(record)

    async def list_incident_events(self, incident_id: UUID) -> List[IncidentEvent]:
        """List all events for an incident"""
        async with self.pool.acquire() as conn:
            query = """
                SELECT * FROM incident_events
                WHERE incident_id = $1
                ORDER BY created_at ASC
            """
            records = await conn.fetch(query, incident_id)
            return [self._record_to_event(r) for r in records]

    # Action Items
    async def create_action_item(self, action_item: ActionItemCreate) -> ActionItem:
        """Create an action item"""
        async with self.pool.acquire() as conn:
            query = """
                INSERT INTO incident_action_items (
                    incident_id, title, description, category, priority, status,
                    assigned_to, due_date, created_by
                ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
                RETURNING *
            """
            record = await conn.fetchrow(
                query,
                action_item.incident_id,
                action_item.title,
                action_item.description,
                action_item.category,
                action_item.priority,
                action_item.status,
                action_item.assigned_to,
                action_item.due_date,
                action_item.created_by
            )
            return self._record_to_action_item(record)

    async def list_action_items(
        self,
        incident_id: UUID,
        status: Optional[str] = None,
        priority: Optional[str] = None
    ) -> List[ActionItem]:
        """List action items for an incident"""
        async with self.pool.acquire() as conn:
            conditions = ["incident_id = $1"]
            params = [incident_id]
            param_count = 2

            if status:
                conditions.append(f"status = ${param_count}")
                params.append(status)
                param_count += 1

            if priority:
                conditions.append(f"priority = ${param_count}")
                params.append(priority)
                param_count += 1

            query = f"""
                SELECT * FROM incident_action_items
                WHERE {' AND '.join(conditions)}
                ORDER BY priority, due_date
            """
            records = await conn.fetch(query, *params)
            return [self._record_to_action_item(r) for r in records]

    # Escalations
    async def create_escalation(self, escalation: EscalationCreate) -> Escalation:
        """Create an escalation record"""
        async with self.pool.acquire() as conn:
            query = """
                INSERT INTO incident_escalations (
                    incident_id, from_role, to_role, escalation_time,
                    contact_method, contacted_person, reason, notes
                ) VALUES ($1, $2, $3, NOW(), $4, $5, $6, $7)
                RETURNING *
            """
            record = await conn.fetchrow(
                query,
                escalation.incident_id,
                escalation.from_role,
                escalation.to_role,
                escalation.contact_method,
                escalation.contacted_person,
                escalation.reason,
                escalation.notes
            )
            return self._record_to_escalation(record)

    async def get_existing_escalation(
        self,
        incident_id: UUID,
        from_role: str,
        to_role: str
    ) -> Optional[Escalation]:
        """Check if an escalation already exists"""
        async with self.pool.acquire() as conn:
            query = """
                SELECT * FROM incident_escalations
                WHERE incident_id = $1 AND from_role = $2 AND to_role = $3
                ORDER BY escalation_time DESC
                LIMIT 1
            """
            record = await conn.fetchrow(query, incident_id, from_role, to_role)
            return self._record_to_escalation(record) if record else None

    async def list_escalations(self, incident_id: UUID) -> List[Escalation]:
        """List escalations for an incident"""
        async with self.pool.acquire() as conn:
            query = """
                SELECT * FROM incident_escalations
                WHERE incident_id = $1
                ORDER BY escalation_time ASC
            """
            records = await conn.fetch(query, incident_id)
            return [self._record_to_escalation(r) for r in records]

    # Communications
    async def create_communication(self, communication: CommunicationCreate) -> Communication:
        """Create a communication record"""
        async with self.pool.acquire() as conn:
            query = """
                INSERT INTO incident_communications (
                    incident_id, channel, audience, subject, content,
                    template_name, created_by
                ) VALUES ($1, $2, $3, $4, $5, $6, $7)
                RETURNING *
            """
            record = await conn.fetchrow(
                query,
                communication.incident_id,
                communication.channel,
                communication.audience,
                communication.subject,
                communication.content,
                communication.template_name,
                communication.created_by
            )
            return self._record_to_communication(record)

    async def list_communications(self, incident_id: UUID) -> List[Communication]:
        """List communications for an incident"""
        async with self.pool.acquire() as conn:
            query = """
                SELECT * FROM incident_communications
                WHERE incident_id = $1
                ORDER BY created_at ASC
            """
            records = await conn.fetch(query, incident_id)
            return [self._record_to_communication(r) for r in records]

    # On-Call Schedule
    async def get_current_on_call(self, role: str) -> Optional[OnCallSchedule]:
        """Get current on-call person for a role"""
        async with self.pool.acquire() as conn:
            query = """
                SELECT * FROM on_call_schedule
                WHERE role = $1
                  AND start_date <= NOW()
                  AND end_date > NOW()
                ORDER BY start_date DESC
                LIMIT 1
            """
            record = await conn.fetchrow(query, role)
            return self._record_to_on_call_schedule(record) if record else None

    # Helper methods
    def _record_to_incident(self, record) -> Incident:
        """Convert database record to Incident model"""
        if not record:
            return None
        return Incident(**dict(record))

    def _record_to_incident_summary(self, record) -> IncidentSummary:
        """Convert database record to IncidentSummary model"""
        if not record:
            return None
        return IncidentSummary(**dict(record))

    def _record_to_event(self, record) -> IncidentEvent:
        """Convert database record to IncidentEvent model"""
        if not record:
            return None
        return IncidentEvent(**dict(record))

    def _record_to_action_item(self, record) -> ActionItem:
        """Convert database record to ActionItem model"""
        if not record:
            return None
        return ActionItem(**dict(record))

    def _record_to_escalation(self, record) -> Escalation:
        """Convert database record to Escalation model"""
        if not record:
            return None
        return Escalation(**dict(record))

    def _record_to_communication(self, record) -> Communication:
        """Convert database record to Communication model"""
        if not record:
            return None
        return Communication(**dict(record))

    def _record_to_on_call_schedule(self, record) -> OnCallSchedule:
        """Convert database record to OnCallSchedule model"""
        if not record:
            return None
        return OnCallSchedule(**dict(record))
