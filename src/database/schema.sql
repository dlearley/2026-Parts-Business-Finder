-- Change Management Database Schema
-- PostgreSQL Implementation

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Change Status Enum
CREATE TYPE change_status AS ENUM (
    'DRAFT',
    'SUBMITTED',
    'UNDER_REVIEW',
    'APPROVED',
    'SCHEDULED',
    'IN_PROGRESS',
    'DEPLOYED',
    'VERIFIED',
    'FAILED',
    'ROLLBACK_INITIATED',
    'ROLLED_BACK',
    'CANCELLED'
);

-- Change Type Enum
CREATE TYPE change_type AS ENUM (
    'CODE',
    'INFRASTRUCTURE',
    'DATABASE',
    'CONFIGURATION',
    'SECURITY'
);

-- Change Category Enum
CREATE TYPE change_category AS ENUM (
    'STANDARD',
    'NORMAL',
    'EXPEDITED',
    'EMERGENCY'
);

-- Risk Level Enum
CREATE TYPE risk_level AS ENUM (
    'LOW',
    'MEDIUM',
    'HIGH',
    'CRITICAL'
);

-- Priority Level Enum
CREATE TYPE priority_level AS ENUM (
    'P0',
    'P1',
    'P2',
    'P3',
    'P4'
);

-- Approval Status Enum
CREATE TYPE approval_status AS ENUM (
    'PENDING',
    'APPROVED',
    'REJECTED',
    'CONDITIONAL'
);

-- Change Requests Table
CREATE TABLE change_requests (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    change_id VARCHAR(50) UNIQUE NOT NULL,
    title VARCHAR(255) NOT NULL,
    description TEXT NOT NULL,
    requester_id UUID NOT NULL,
    requester_name VARCHAR(100) NOT NULL,
    requester_email VARCHAR(100) NOT NULL,
    requester_team VARCHAR(100),
    change_type change_type NOT NULL,
    change_category change_category NOT NULL,
    risk_level risk_level NOT NULL,
    priority_level priority_level NOT NULL,
    status change_status NOT NULL DEFAULT 'DRAFT',
    target_deployment_date TIMESTAMP WITH TIME ZONE,
    actual_deployment_date TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    scheduled_window_start TIMESTAMP WITH TIME ZONE,
    scheduled_window_end TIMESTAMP WITH TIME ZONE,
    estimated_duration_minutes INTEGER,
    actual_duration_minutes INTEGER,
    rollback_plan TEXT NOT NULL,
    rollback_duration_minutes INTEGER,
    testing_strategy TEXT NOT NULL,
    validation_criteria TEXT NOT NULL,
    monitoring_plan TEXT NOT NULL,
    impact_assessment_score DECIMAL(5,2),
    business_justification TEXT NOT NULL,
    implementation_notes TEXT,
    post_deployment_notes TEXT,
    cancelled_reason TEXT,
    failed_reason TEXT,
    rolled_back_reason TEXT
);

-- Change Request Versions Table
CREATE TABLE change_request_versions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    change_request_id UUID NOT NULL REFERENCES change_requests(id) ON DELETE CASCADE,
    version_number INTEGER NOT NULL,
    title VARCHAR(255) NOT NULL,
    description TEXT NOT NULL,
    change_details JSONB NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_by_id UUID NOT NULL,
    created_by_name VARCHAR(100) NOT NULL,
    notes TEXT
);

-- Affected Systems Table
CREATE TABLE affected_systems (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    change_request_id UUID NOT NULL REFERENCES change_requests(id) ON DELETE CASCADE,
    system_name VARCHAR(100) NOT NULL,
    system_type VARCHAR(50) NOT NULL,
    component VARCHAR(100),
    impact_description TEXT,
    owner_team VARCHAR(100),
    owner_email VARCHAR(100),
    criticality_level VARCHAR(20)
);

-- Dependencies Table
CREATE TABLE change_dependencies (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    change_request_id UUID NOT NULL REFERENCES change_requests(id) ON DELETE CASCADE,
    dependency_type VARCHAR(50) NOT NULL, -- HARD, SOFT, TRANSITIVE, TEMPORAL
    dependent_on VARCHAR(255) NOT NULL,
    version_requirement VARCHAR(50),
    criticality_level VARCHAR(20),
    notes TEXT
);

-- Approval Workflow Table
CREATE TABLE approval_workflow (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    change_request_id UUID NOT NULL REFERENCES change_requests(id) ON DELETE CASCADE,
    approver_role VARCHAR(50) NOT NULL, -- SERVICE_OWNER, TECH_LEAD, QA_LEAD, etc.
    approver_id UUID,
    approver_name VARCHAR(100),
    approver_email VARCHAR(100),
    status approval_status NOT NULL DEFAULT 'PENDING',
    comments TEXT,
    approved_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    order_index INTEGER NOT NULL
);

-- Approval History Table
CREATE TABLE approval_history (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    approval_workflow_id UUID NOT NULL REFERENCES approval_workflow(id) ON DELETE CASCADE,
    status approval_status NOT NULL,
    comments TEXT,
    created_by_id UUID NOT NULL,
    created_by_name VARCHAR(100) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Comments and Discussions Table
CREATE TABLE change_comments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    change_request_id UUID NOT NULL REFERENCES change_requests(id) ON DELETE CASCADE,
    parent_comment_id UUID REFERENCES change_comments(id) ON DELETE CASCADE,
    author_id UUID NOT NULL,
    author_name VARCHAR(100) NOT NULL,
    author_email VARCHAR(100) NOT NULL,
    content TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    is_resolved BOOLEAN DEFAULT FALSE
);

-- Attachments Table
CREATE TABLE change_attachments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    change_request_id UUID NOT NULL REFERENCES change_requests(id) ON DELETE CASCADE,
    file_name VARCHAR(255) NOT NULL,
    file_type VARCHAR(50) NOT NULL,
    file_size_bytes BIGINT NOT NULL,
    storage_path VARCHAR(512) NOT NULL,
    storage_type VARCHAR(50) NOT NULL, -- S3, LOCAL, DATABASE
    uploaded_by_id UUID NOT NULL,
    uploaded_by_name VARCHAR(100) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    attachment_type VARCHAR(50) -- DESIGN_DOC, TEST_PLAN, ROLLBACK_PLAN, etc.
);

-- Deployment Steps Table
CREATE TABLE deployment_steps (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    change_request_id UUID NOT NULL REFERENCES change_requests(id) ON DELETE CASCADE,
    step_number INTEGER NOT NULL,
    description TEXT NOT NULL,
    command TEXT,
    script_path VARCHAR(255),
    expected_duration_minutes INTEGER,
    actual_duration_minutes INTEGER,
    status VARCHAR(20), -- PENDING, IN_PROGRESS, COMPLETED, FAILED, SKIPPED
    started_at TIMESTAMP WITH TIME ZONE,
    completed_at TIMESTAMP WITH TIME ZONE,
    output_log TEXT,
    error_log TEXT
);

-- Deployment History Table
CREATE TABLE deployment_history (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    change_request_id UUID NOT NULL REFERENCES change_requests(id) ON DELETE CASCADE,
    deployment_attempt INTEGER NOT NULL,
    status VARCHAR(20) NOT NULL, -- STARTED, COMPLETED, FAILED, ROLLED_BACK
    started_at TIMESTAMP WITH TIME ZONE NOT NULL,
    completed_at TIMESTAMP WITH TIME ZONE,
    deployed_by_id UUID,
    deployed_by_name VARCHAR(100),
    notes TEXT
);

-- Rollback Steps Table
CREATE TABLE rollback_steps (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    change_request_id UUID NOT NULL REFERENCES change_requests(id) ON DELETE CASCADE,
    step_number INTEGER NOT NULL,
    description TEXT NOT NULL,
    command TEXT,
    script_path VARCHAR(255),
    expected_duration_minutes INTEGER,
    actual_duration_minutes INTEGER,
    status VARCHAR(20),
    started_at TIMESTAMP WITH TIME ZONE,
    completed_at TIMESTAMP WITH TIME ZONE,
    output_log TEXT,
    error_log TEXT
);

-- Monitoring Metrics Table
CREATE TABLE change_monitoring_metrics (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    change_request_id UUID NOT NULL REFERENCES change_requests(id) ON DELETE CASCADE,
    metric_name VARCHAR(100) NOT NULL,
    metric_type VARCHAR(50) NOT NULL, -- LATENCY, ERROR_RATE, THROUGHPUT, etc.
    baseline_value DECIMAL(20,6),
    post_deployment_value DECIMAL(20,6),
    threshold_value DECIMAL(20,6),
    is_within_threshold BOOLEAN,
    measured_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Audit Trail Table
CREATE TABLE change_audit_trail (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    change_request_id UUID NOT NULL REFERENCES change_requests(id) ON DELETE CASCADE,
    action_type VARCHAR(50) NOT NULL, -- CREATED, UPDATED, STATUS_CHANGED, etc.
    action_details JSONB NOT NULL,
    performed_by_id UUID,
    performed_by_name VARCHAR(100),
    performed_by_email VARCHAR(100),
    performed_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ip_address VARCHAR(50),
    user_agent TEXT
);

-- Change Calendar Table
CREATE TABLE change_calendar (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    change_request_id UUID REFERENCES change_requests(id) ON DELETE SET NULL,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    start_time TIMESTAMP WITH TIME ZONE NOT NULL,
    end_time TIMESTAMP WITH TIME ZONE NOT NULL,
    is_blackout_window BOOLEAN DEFAULT FALSE,
    blackout_reason TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_by_id UUID,
    created_by_name VARCHAR(100)
);

-- Notification Log Table
CREATE TABLE change_notifications (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    change_request_id UUID REFERENCES change_requests(id) ON DELETE SET NULL,
    notification_type VARCHAR(50) NOT NULL, -- EMAIL, SLACK, TEAMS, WEBHOOK
    recipient_type VARCHAR(50) NOT NULL, -- USER, TEAM, CHANNEL
    recipient_id UUID,
    recipient_name VARCHAR(100),
    recipient_email VARCHAR(100),
    subject VARCHAR(255),
    message TEXT,
    status VARCHAR(20) NOT NULL, -- PENDING, SENT, FAILED
    sent_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Integration Points Table
CREATE TABLE change_integrations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    change_request_id UUID NOT NULL REFERENCES change_requests(id) ON DELETE CASCADE,
    integration_type VARCHAR(50) NOT NULL, -- CI_CD, GIT, TERRAFORM, etc.
    external_id VARCHAR(255),
    external_system VARCHAR(100),
    integration_status VARCHAR(20),
    integration_data JSONB,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Create indexes for performance
CREATE INDEX idx_change_requests_status ON change_requests(status);
CREATE INDEX idx_change_requests_change_id ON change_requests(change_id);
CREATE INDEX idx_change_requests_requester_id ON change_requests(requester_id);
CREATE INDEX idx_change_requests_target_date ON change_requests(target_deployment_date);
CREATE INDEX idx_change_requests_created_at ON change_requests(created_at);
CREATE INDEX idx_affected_systems_change_id ON affected_systems(change_request_id);
CREATE INDEX idx_approval_workflow_change_id ON approval_workflow(change_request_id);
CREATE INDEX idx_approval_workflow_status ON approval_workflow(status);
CREATE INDEX idx_change_comments_change_id ON change_comments(change_request_id);
CREATE INDEX idx_change_calendar_time ON change_calendar(start_time, end_time);
CREATE INDEX idx_deployment_steps_change_id ON deployment_steps(change_request_id);

-- Create triggers for automatic timestamp updates
CREATE OR REPLACE FUNCTION update_change_request_timestamp()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_change_request_timestamp_trigger
BEFORE UPDATE ON change_requests
FOR EACH ROW
EXECUTE FUNCTION update_change_request_timestamp();

CREATE OR REPLACE FUNCTION update_approval_workflow_timestamp()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_approval_workflow_timestamp_trigger
BEFORE UPDATE ON approval_workflow
FOR EACH ROW
EXECUTE FUNCTION update_approval_workflow_timestamp();

CREATE OR REPLACE FUNCTION update_comment_timestamp()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_comment_timestamp_trigger
BEFORE UPDATE ON change_comments
FOR EACH ROW
EXECUTE FUNCTION update_comment_timestamp();
