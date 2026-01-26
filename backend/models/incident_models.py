"""
Incident Tracking Models
Parts Business Finder Incident Management System
"""

from datetime import datetime
from enum import Enum
from typing import Optional, List
from pydantic import BaseModel, Field, validator
from uuid import UUID, uuid4


class IncidentSeverity(str, Enum):
    """Incident severity levels"""
    P0 = "P0"
    P1 = "P1"
    P2 = "P2"
    P3 = "P3"


class IncidentStatus(str, Enum):
    """Incident status values"""
    OPEN = "open"
    INVESTIGATING = "investigating"
    MITIGATING = "mitigating"
    RESOLVED = "resolved"
    CLOSED = "closed"


class IncidentType(str, Enum):
    """Incident types"""
    PRODUCTION = "production"
    BUSINESS_CONTINUITY = "business_continuity"
    SECURITY = "security"
    CUSTOMER_SUPPORT = "customer_support"


class OnCallRole(str, Enum):
    """On-call roles"""
    PRIMARY = "primary"
    SECONDARY = "secondary"
    BACKUP = "backup"


class ActionItemStatus(str, Enum):
    """Action item status"""
    ASSIGNED = "assigned"
    IN_PROGRESS = "in_progress"
    COMPLETED = "completed"
    VERIFIED = "verified"
    BLOCKED = "blocked"


class ActionItemPriority(str, Enum):
    """Action item priority"""
    P0 = "P0"
    P1 = "P1"
    P2 = "P2"
    P3 = "P3"


class ActionItemCategory(str, Enum):
    """Action item categories"""
    PREVENTION = "prevention"
    DETECTION = "detection"
    RESPONSE = "response"
    DOCUMENTATION = "documentation"
    TRAINING = "training"


# Base Models
class TimestampMixin(BaseModel):
    """Mixin for timestamp fields"""
    created_at: datetime
    updated_at: Optional[datetime] = None


class UserReference(BaseModel):
    """Reference to a user"""
    id: UUID
    email: str
    full_name: str

    class Config:
        from_attributes = True


# Incident Models
class IncidentBase(BaseModel):
    """Base incident model"""
    title: str = Field(..., min_length=10, max_length=500)
    description: Optional[str] = None
    severity: IncidentSeverity
    status: IncidentStatus = IncidentStatus.OPEN
    incident_type: IncidentType

    # Impact assessment
    customers_affected: int = 0
    percentage_affected: float = 0.0
    regions_affected: List[str] = []
    services_affected: List[str] = []
    revenue_impact: float = 0.0


class IncidentCreate(IncidentBase):
    """Model for creating a new incident"""
    incident_number: Optional[str] = None  # Auto-generated if not provided
    created_by: UUID
    incident_commander_id: Optional[UUID] = None
    technical_lead_id: Optional[UUID] = None
    communications_lead_id: Optional[UUID] = None


class IncidentUpdate(BaseModel):
    """Model for updating an incident"""
    title: Optional[str] = None
    description: Optional[str] = None
    severity: Optional[IncidentSeverity] = None
    status: Optional[IncidentStatus] = None

    # Impact assessment updates
    customers_affected: Optional[int] = None
    percentage_affected: Optional[float] = None
    regions_affected: Optional[List[str]] = None
    services_affected: Optional[List[str]] = None
    revenue_impact: Optional[float] = None

    # Timing updates
    acknowledged_at: Optional[datetime] = None
    investigating_at: Optional[datetime] = None
    mitigating_at: Optional[datetime] = None
    resolved_at: Optional[datetime] = None
    closed_at: Optional[datetime] = None

    # People updates
    incident_commander_id: Optional[UUID] = None
    technical_lead_id: Optional[UUID] = None
    communications_lead_id: Optional[UUID] = None

    # Tracking
    war_room_channel: Optional[str] = None
    status_page_url: Optional[str] = None
    incident_tracker_url: Optional[str] = None

    # RCA
    rca_required: Optional[bool] = None
    rca_document_url: Optional[str] = None
    rca_scheduled_at: Optional[datetime] = None
    rca_completed_at: Optional[datetime] = None

    updated_by: UUID


class Incident(IncidentBase, TimestampMixin):
    """Complete incident model"""
    id: UUID
    incident_number: str
    detected_at: datetime
    acknowledged_at: Optional[datetime] = None
    investigating_at: Optional[datetime] = None
    mitigating_at: Optional[datetime] = None
    resolved_at: Optional[datetime] = None
    closed_at: Optional[datetime] = None

    # Duration tracking
    time_to_detect_seconds: Optional[int] = None
    time_to_respond_seconds: Optional[int] = None
    time_to_resolve_seconds: Optional[int] = None

    # People
    incident_commander: Optional[UserReference] = None
    technical_lead: Optional[UserReference] = None
    communications_lead: Optional[UserReference] = None

    # Tracking
    war_room_channel: Optional[str] = None
    status_page_url: Optional[str] = None
    incident_tracker_url: Optional[str] = None

    # RCA
    rca_required: bool = False
    rca_document_url: Optional[str] = None
    rca_scheduled_at: Optional[datetime] = None
    rca_completed_at: Optional[datetime] = None

    # Metadata
    created_by: Optional[UserReference] = None
    updated_by: Optional[UserReference] = None

    class Config:
        from_attributes = True


class IncidentSummary(BaseModel):
    """Simplified incident model for lists"""
    id: UUID
    incident_number: str
    title: str
    severity: IncidentSeverity
    status: IncidentStatus
    incident_type: IncidentType
    detected_at: datetime
    customers_affected: int
    revenue_impact: float
    war_room_channel: Optional[str] = None

    class Config:
        from_attributes = True


# Incident Event Models
class IncidentEventBase(BaseModel):
    """Base incident event model"""
    event_type: str = Field(..., min_length=1, max_length=50)
    title: str = Field(..., min_length=5, max_length=500)
    description: Optional[str] = None
    event_data: Optional[dict] = None


class IncidentEventCreate(IncidentEventBase):
    """Model for creating a new event"""
    incident_id: UUID
    created_by: UUID


class IncidentEvent(IncidentEventBase, TimestampMixin):
    """Complete incident event model"""
    id: UUID
    incident_id: UUID
    created_by: Optional[UserReference] = None

    class Config:
        from_attributes = True


# Action Item Models
class ActionItemBase(BaseModel):
    """Base action item model"""
    title: str = Field(..., min_length=5, max_length=500)
    description: Optional[str] = None
    category: ActionItemCategory
    priority: ActionItemPriority = ActionItemPriority.P2
    status: ActionItemStatus = ActionItemStatus.ASSIGNED


class ActionItemCreate(ActionItemBase):
    """Model for creating a new action item"""
    incident_id: UUID
    assigned_to: Optional[UUID] = None
    due_date: Optional[datetime] = None
    created_by: UUID


class ActionItemUpdate(BaseModel):
    """Model for updating an action item"""
    title: Optional[str] = None
    description: Optional[str] = None
    category: Optional[ActionItemCategory] = None
    priority: Optional[ActionItemPriority] = None
    status: Optional[ActionItemStatus] = None
    assigned_to: Optional[UUID] = None
    due_date: Optional[datetime] = None
    completed_at: Optional[datetime] = None
    verified_at: Optional[datetime] = None
    verification_notes: Optional[str] = None
    blocked_by: Optional[UUID] = None
    blocking_reasons: Optional[List[str]] = None
    updated_by: UUID


class ActionItem(ActionItemBase, TimestampMixin):
    """Complete action item model"""
    id: UUID
    incident_id: UUID

    # Assignment
    assigned_to: Optional[UserReference] = None
    assigned_at: Optional[datetime] = None

    # Due date
    due_date: Optional[datetime] = None

    # Completion
    completed_at: Optional[datetime] = None
    verified_at: Optional[datetime] = None
    verification_notes: Optional[str] = None

    # Blocking
    blocked_by: Optional["ActionItem"] = None
    blocking_reasons: Optional[List[str]] = None

    # Metadata
    created_by: Optional[UserReference] = None
    updated_by: Optional[UserReference] = None

    class Config:
        from_attributes = True


# Escalation Models
class EscalationBase(BaseModel):
    """Base escalation model"""
    from_role: str = Field(..., min_length=1, max_length=100)
    to_role: str = Field(..., min_length=1, max_length=100)
    contact_method: str = Field(..., min_length=1, max_length=50)
    reason: Optional[str] = None
    notes: Optional[str] = None


class EscalationCreate(EscalationBase):
    """Model for creating a new escalation"""
    incident_id: UUID
    contacted_person: Optional[str] = None


class Escalation(EscalationBase):
    """Complete escalation model"""
    id: UUID
    incident_id: UUID
    escalation_time: datetime
    contacted_person: Optional[str] = None
    acknowledged_at: Optional[datetime] = None
    acknowledged_by: Optional[UserReference] = None

    class Config:
        from_attributes = True


# Communication Models
class CommunicationChannel(str, Enum):
    """Communication channels"""
    SLACK = "slack"
    EMAIL = "email"
    STATUS_PAGE = "status_page"
    IN_APP = "in_app"
    PHONE = "phone"


class CommunicationAudience(str, Enum):
    """Communication audiences"""
    INTERNAL = "internal"
    CUSTOMER = "customer"
    EXECUTIVE = "executive"
    PUBLIC = "public"


class CommunicationStatus(str, Enum):
    """Communication status"""
    DRAFT = "draft"
    SENT = "sent"
    DELIVERED = "delivered"
    FAILED = "failed"


class CommunicationBase(BaseModel):
    """Base communication model"""
    channel: CommunicationChannel
    audience: CommunicationAudience
    subject: Optional[str] = None
    content: str = Field(..., min_length=1)


class CommunicationCreate(CommunicationBase):
    """Model for creating a new communication"""
    incident_id: UUID
    created_by: UUID
    template_name: Optional[str] = None


class Communication(CommunicationBase):
    """Complete communication model"""
    id: UUID
    incident_id: UUID
    status: CommunicationStatus = CommunicationStatus.DRAFT
    sent_at: Optional[datetime] = None
    created_at: datetime
    created_by: Optional[UserReference] = None
    template_name: Optional[str] = None

    class Config:
        from_attributes = True


# On-Call Models
class OnCallScheduleBase(BaseModel):
    """Base on-call schedule model"""
    team: str = Field(..., min_length=1, max_length=100)
    role: OnCallRole


class OnCallScheduleCreate(OnCallScheduleBase):
    """Model for creating an on-call schedule"""
    user_id: UUID
    start_date: datetime
    end_date: datetime

    @validator('end_date')
    def end_date_after_start_date(cls, v, values):
        if 'start_date' in values and v <= values['start_date']:
            raise ValueError('end_date must be after start_date')
        return v


class OnCallSchedule(OnCallScheduleBase, TimestampMixin):
    """Complete on-call schedule model"""
    id: UUID
    user_id: UUID
    start_date: datetime
    end_date: datetime
    user: Optional[UserReference] = None

    class Config:
        from_attributes = True


# SLA Target Models
class SLATargetBase(BaseModel):
    """Base SLA target model"""
    incident_severity: IncidentSeverity
    incident_type: IncidentType

    # Time targets
    ttd_target_seconds: Optional[int] = None
    ttd_warning_seconds: Optional[int] = None
    ttr_target_seconds: Optional[int] = None
    ttr_warning_seconds: Optional[int] = None
    mttr_target_seconds: Optional[int] = None
    mttr_warning_seconds: Optional[int] = None

    # RTO/RPO
    rto_target_seconds: Optional[int] = None
    rpo_target_seconds: Optional[int] = None


class SLATarget(SLATargetBase, TimestampMixin):
    """Complete SLA target model"""
    id: UUID

    class Config:
        from_attributes = True


# Query and Response Models
class IncidentListResponse(BaseModel):
    """Response model for incident list"""
    total: int
    page: int
    page_size: int
    incidents: List[IncidentSummary]


class IncidentDetailResponse(BaseModel):
    """Response model for incident detail"""
    incident: Incident
    events: List[IncidentEvent]
    action_items: List[ActionItem]
    escalations: List[Escalation]
    communications: List[Communication]


class MetricsResponse(BaseModel):
    """Response model for metrics"""
    mttD: Optional[float] = None  # Mean Time to Detect
    mttR: Optional[float] = None  # Mean Time to Respond
    mttResolution: Optional[float] = None  # Mean Time to Resolution
    incident_frequency: Optional[int] = None
    severity_distribution: Optional[dict] = None
    rto_compliance: Optional[float] = None
    rpo_compliance: Optional[float] = None


class HealthResponse(BaseModel):
    """Health check response"""
    status: str
    timestamp: datetime
    version: str
    dependencies: dict


class ErrorResponse(BaseModel):
    """Error response model"""
    error: str
    message: str
    details: Optional[dict] = None
    timestamp: datetime = Field(default_factory=datetime.utcnow)


# Update forward references
ActionItem.model_rebuild()
