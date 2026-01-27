from datetime import datetime
from typing import List, Optional, Dict, Any
from enum import Enum
from pydantic import BaseModel, Field, validator
from uuid import UUID, uuid4


class ChangeType(str, Enum):
    CODE = "CODE"
    INFRASTRUCTURE = "INFRASTRUCTURE"
    DATABASE = "DATABASE"
    CONFIGURATION = "CONFIGURATION"
    SECURITY = "SECURITY"


class ChangeCategory(str, Enum):
    STANDARD = "STANDARD"
    NORMAL = "NORMAL"
    EXPEDITED = "EXPEDITED"
    EMERGENCY = "EMERGENCY"


class RiskLevel(str, Enum):
    LOW = "LOW"
    MEDIUM = "MEDIUM"
    HIGH = "HIGH"
    CRITICAL = "CRITICAL"


class PriorityLevel(str, Enum):
    P0 = "P0"
    P1 = "P1"
    P2 = "P2"
    P3 = "P3"
    P4 = "P4"


class ChangeStatus(str, Enum):
    DRAFT = "DRAFT"
    SUBMITTED = "SUBMITTED"
    UNDER_REVIEW = "UNDER_REVIEW"
    APPROVED = "APPROVED"
    SCHEDULED = "SCHEDULED"
    IN_PROGRESS = "IN_PROGRESS"
    DEPLOYED = "DEPLOYED"
    VERIFIED = "VERIFIED"
    FAILED = "FAILED"
    ROLLBACK_INITIATED = "ROLLBACK_INITIATED"
    ROLLED_BACK = "ROLLED_BACK"
    CANCELLED = "CANCELLED"


class ApproverRole(str, Enum):
    SERVICE_OWNER = "SERVICE_OWNER"
    TECH_LEAD = "TECH_LEAD"
    QA_LEAD = "QA_LEAD"
    SECURITY_LEAD = "SECURITY_LEAD"
    OPERATIONS_LEAD = "OPERATIONS_LEAD"
    COMPLIANCE_OFFICER = "COMPLIANCE_OFFICER"
    EXECUTIVE_SPONSOR = "EXECUTIVE_SPONSOR"


class ApprovalStatus(str, Enum):
    PENDING = "PENDING"
    APPROVED = "APPROVED"
    REJECTED = "REJECTED"
    CONDITIONAL = "CONDITIONAL"


class AffectedSystem(BaseModel):
    system_name: str = Field(..., max_length=100)
    system_type: str = Field(..., max_length=50)
    component: Optional[str] = Field(None, max_length=100)
    impact_description: Optional[str] = None
    owner_team: Optional[str] = Field(None, max_length=100)
    owner_email: Optional[str] = Field(None, max_length=100)
    criticality_level: Optional[str] = Field(None, max_length=20)


class ChangeDependency(BaseModel):
    dependency_type: str = Field(..., max_length=50)  # HARD, SOFT, TRANSITIVE, TEMPORAL
    dependent_on: str = Field(..., max_length=255)
    version_requirement: Optional[str] = Field(None, max_length=50)
    criticality_level: Optional[str] = Field(None, max_length=20)
    notes: Optional[str] = None


class DeploymentStep(BaseModel):
    step_number: int
    description: str
    command: Optional[str] = None
    script_path: Optional[str] = None
    expected_duration_minutes: Optional[int] = None
    actual_duration_minutes: Optional[int] = None
    status: Optional[str] = Field(None, max_length=20)  # PENDING, IN_PROGRESS, COMPLETED, FAILED, SKIPPED
    started_at: Optional[datetime] = None
    completed_at: Optional[datetime] = None
    output_log: Optional[str] = None
    error_log: Optional[str] = None


class RollbackStep(BaseModel):
    step_number: int
    description: str
    command: Optional[str] = None
    script_path: Optional[str] = None
    expected_duration_minutes: Optional[int] = None
    actual_duration_minutes: Optional[int] = None
    status: Optional[str] = Field(None, max_length=20)
    started_at: Optional[datetime] = None
    completed_at: Optional[datetime] = None
    output_log: Optional[str] = None
    error_log: Optional[str] = None


class MonitoringMetric(BaseModel):
    metric_name: str = Field(..., max_length=100)
    metric_type: str = Field(..., max_length=50)  # LATENCY, ERROR_RATE, THROUGHPUT, etc.
    baseline_value: Optional[float] = None
    post_deployment_value: Optional[float] = None
    threshold_value: Optional[float] = None
    is_within_threshold: Optional[bool] = None
    measured_at: Optional[datetime] = None


class ApprovalWorkflow(BaseModel):
    id: Optional[UUID] = None
    change_request_id: UUID
    approver_role: ApproverRole
    approver_id: Optional[UUID] = None
    approver_name: Optional[str] = Field(None, max_length=100)
    approver_email: Optional[str] = Field(None, max_length=100)
    status: ApprovalStatus = ApprovalStatus.PENDING
    comments: Optional[str] = None
    approved_at: Optional[datetime] = None
    order_index: int


class ApprovalHistory(BaseModel):
    status: ApprovalStatus
    comments: Optional[str] = None
    created_by_id: UUID
    created_by_name: str = Field(..., max_length=100)


class ChangeComment(BaseModel):
    id: Optional[UUID] = None
    parent_comment_id: Optional[UUID] = None
    author_id: UUID
    author_name: str = Field(..., max_length=100)
    author_email: str = Field(..., max_length=100)
    content: str
    is_resolved: bool = False


class ChangeAttachment(BaseModel):
    file_name: str = Field(..., max_length=255)
    file_type: str = Field(..., max_length=50)
    file_size_bytes: int
    storage_path: str = Field(..., max_length=512)
    storage_type: str = Field(..., max_length=50)  # S3, LOCAL, DATABASE
    attachment_type: Optional[str] = Field(None, max_length=50)  # DESIGN_DOC, TEST_PLAN, etc.


class ChangeRequestCreate(BaseModel):
    title: str = Field(..., max_length=255)
    description: str
    change_type: ChangeType
    change_category: ChangeCategory = ChangeCategory.STANDARD
    risk_level: RiskLevel
    priority_level: PriorityLevel
    target_deployment_date: Optional[datetime] = None
    estimated_duration_minutes: Optional[int] = None
    rollback_duration_minutes: Optional[int] = None
    business_justification: str
    implementation_notes: Optional[str] = None
    affected_systems: List[AffectedSystem] = []
    dependencies: List[ChangeDependency] = []
    deployment_steps: List[DeploymentStep] = []
    rollback_steps: List[RollbackStep] = []
    testing_strategy: str
    validation_criteria: str
    monitoring_plan: str
    impact_assessment_score: Optional[float] = Field(None, ge=1.0, le=4.0)


class ChangeRequestUpdate(BaseModel):
    title: Optional[str] = Field(None, max_length=255)
    description: Optional[str] = None
    change_type: Optional[ChangeType] = None
    change_category: Optional[ChangeCategory] = None
    risk_level: Optional[RiskLevel] = None
    priority_level: Optional[PriorityLevel] = None
    target_deployment_date: Optional[datetime] = None
    estimated_duration_minutes: Optional[int] = None
    rollback_duration_minutes: Optional[int] = None
    business_justification: Optional[str] = None
    implementation_notes: Optional[str] = None
    testing_strategy: Optional[str] = None
    validation_criteria: Optional[str] = None
    monitoring_plan: Optional[str] = None
    impact_assessment_score: Optional[float] = Field(None, ge=1.0, le=4.0)


class ChangeRequestResponse(BaseModel):
    id: UUID
    change_id: str
    title: str
    description: str
    requester_id: UUID
    requester_name: str
    requester_email: str
    requester_team: Optional[str] = None
    change_type: ChangeType
    change_category: ChangeCategory
    risk_level: RiskLevel
    priority_level: PriorityLevel
    status: ChangeStatus
    target_deployment_date: Optional[datetime] = None
    actual_deployment_date: Optional[datetime] = None
    created_at: datetime
    updated_at: datetime
    scheduled_window_start: Optional[datetime] = None
    scheduled_window_end: Optional[datetime] = None
    estimated_duration_minutes: Optional[int] = None
    actual_duration_minutes: Optional[int] = None
    rollback_duration_minutes: Optional[int] = None
    business_justification: str
    implementation_notes: Optional[str] = None
    post_deployment_notes: Optional[str] = None
    cancelled_reason: Optional[str] = None
    failed_reason: Optional[str] = None
    rolled_back_reason: Optional[str] = None
    testing_strategy: str
    validation_criteria: str
    monitoring_plan: str
    impact_assessment_score: Optional[float] = None


class ChangeRequestDetailResponse(ChangeRequestResponse):
    affected_systems: List[AffectedSystem] = []
    dependencies: List[ChangeDependency] = []
    deployment_steps: List[DeploymentStep] = []
    rollback_steps: List[RollbackStep] = []
    approval_workflow: List[ApprovalWorkflow] = []
    monitoring_metrics: List[MonitoringMetric] = []


class ChangeRequestListResponse(BaseModel):
    items: List[ChangeRequestResponse]
    total: int
    page: int
    page_size: int


class ApprovalRequest(BaseModel):
    comments: Optional[str] = None


class ScheduleRequest(BaseModel):
    scheduled_window_start: datetime
    scheduled_window_end: datetime
    notes: Optional[str] = None


class DeployRequest(BaseModel):
    deployed_by_id: UUID
    deployed_by_name: str = Field(..., max_length=100)
    notes: Optional[str] = None


class RollbackRequest(BaseModel):
    initiated_by_id: UUID
    initiated_by_name: str = Field(..., max_length=100)
    reason: str
    notes: Optional[str] = None


class CommentRequest(BaseModel):
    content: str


class AttachmentRequest(BaseModel):
    file_name: str = Field(..., max_length=255)
    file_type: str = Field(..., max_length=50)
    file_size_bytes: int
    storage_path: str = Field(..., max_length=512)
    storage_type: str = Field(..., max_length=50)
    attachment_type: Optional[str] = Field(None, max_length=50)


class AuditTrailEntry(BaseModel):
    action_type: str
    action_details: Dict[str, Any]
    performed_by_id: Optional[UUID] = None
    performed_by_name: Optional[str] = None
    performed_by_email: Optional[str] = None
    performed_at: datetime
    ip_address: Optional[str] = None
    user_agent: Optional[str] = None
