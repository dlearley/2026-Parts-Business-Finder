-- Incident Tracking Database Schema
-- Parts Business Finder Incident Management System

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Enums for incident fields
CREATE TYPE incident_severity AS ENUM ('P0', 'P1', 'P2', 'P3');
CREATE TYPE incident_status AS ENUM ('open', 'investigating', 'mitigating', 'resolved', 'closed');
CREATE TYPE incident_type AS ENUM ('production', 'business_continuity', 'security', 'customer_support');

-- Main incidents table
CREATE TABLE incidents (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    incident_number VARCHAR(50) UNIQUE NOT NULL,
    title VARCHAR(500) NOT NULL,
    description TEXT,
    severity incident_severity NOT NULL,
    status incident_status DEFAULT 'open',
    incident_type incident_type NOT NULL,

    -- Impact assessment
    customers_affected INTEGER DEFAULT 0,
    percentage_affected DECIMAL(5,2) DEFAULT 0.00,
    regions_affected TEXT[],
    services_affected TEXT[],
    revenue_impact DECIMAL(12,2) DEFAULT 0.00,

    -- Timing
    detected_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    acknowledged_at TIMESTAMP WITH TIME ZONE,
    investigating_at TIMESTAMP WITH TIME ZONE,
    mitigating_at TIMESTAMP WITH TIME ZONE,
    resolved_at TIMESTAMP WITH TIME ZONE,
    closed_at TIMESTAMP WITH TIME ZONE,

    -- Duration tracking
    time_to_detect_seconds INTEGER,
    time_to_respond_seconds INTEGER,
    time_to_resolve_seconds INTEGER,

    -- People
    incident_commander_id UUID REFERENCES users(id),
    technical_lead_id UUID REFERENCES users(id),
    communications_lead_id UUID REFERENCES users(id),

    -- War room and tracking
    war_room_channel VARCHAR(100),
    status_page_url VARCHAR(500),
    incident_tracker_url VARCHAR(500),

    -- RCA
    rca_document_url VARCHAR(500),
    rca_required BOOLEAN DEFAULT FALSE,
    rca_scheduled_at TIMESTAMP WITH TIME ZONE,
    rca_completed_at TIMESTAMP WITH TIME ZONE,

    -- Metadata
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    created_by UUID REFERENCES users(id),
    updated_by UUID REFERENCES users(id),

    -- Indexes for common queries
    INDEX idx_incidents_severity (severity),
    INDEX idx_incidents_status (status),
    INDEX idx_incidents_type (incident_type),
    INDEX idx_incidents_detected_at (detected_at),
    INDEX idx_incidents_incident_number (incident_number)
);

-- Incident timeline events
CREATE TABLE incident_events (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    incident_id UUID NOT NULL REFERENCES incidents(id) ON DELETE CASCADE,

    -- Event details
    event_type VARCHAR(50) NOT NULL, -- e.g., 'status_change', 'update', 'escalation', 'communication'
    title VARCHAR(500) NOT NULL,
    description TEXT,

    -- Event metadata
    event_data JSONB,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    created_by UUID REFERENCES users(id),

    -- Indexes
    INDEX idx_incident_events_incident_id (incident_id),
    INDEX idx_incident_events_created_at (created_at),
    INDEX idx_incident_events_type (event_type)
);

-- Incident action items
CREATE TABLE incident_action_items (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    incident_id UUID NOT NULL REFERENCES incidents(id) ON DELETE CASCADE,

    -- Action item details
    title VARCHAR(500) NOT NULL,
    description TEXT,
    category VARCHAR(50), -- 'prevention', 'detection', 'response', 'documentation', 'training'
    priority VARCHAR(10) DEFAULT 'P2', -- P0, P1, P2, P3
    status VARCHAR(20) DEFAULT 'assigned', -- assigned, in_progress, completed, verified, blocked

    -- Assignment
    assigned_to UUID REFERENCES users(id),
    assigned_at TIMESTAMP WITH TIME ZONE,

    -- Due date
    due_date TIMESTAMP WITH TIME ZONE,

    -- Completion
    completed_at TIMESTAMP WITH TIME ZONE,
    verified_at TIMESTAMP WITH TIME ZONE,
    verification_notes TEXT,

    -- Blocking
    blocked_by UUID REFERENCES incident_action_items(id),
    blocking_reasons TEXT[],

    -- Metadata
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    created_by UUID REFERENCES users(id),
    updated_by UUID REFERENCES users(id),

    -- Indexes
    INDEX idx_action_items_incident_id (incident_id),
    INDEX idx_action_items_assigned_to (assigned_to),
    INDEX idx_action_items_status (status),
    INDEX idx_action_items_priority (priority),
    INDEX idx_action_items_due_date (due_date)
);

-- Escalation records
CREATE TABLE incident_escalations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    incident_id UUID NOT NULL REFERENCES incidents(id) ON DELETE CASCADE,

    -- Escalation details
    from_role VARCHAR(100) NOT NULL,
    to_role VARCHAR(100) NOT NULL,
    escalation_time TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),

    -- Contact information
    contacted_person VARCHAR(200),
    contact_method VARCHAR(50), -- 'pagerduty', 'slack', 'email', 'phone'

    -- Reason and notes
    reason TEXT,
    notes TEXT,

    -- Response
    acknowledged_at TIMESTAMP WITH TIME ZONE,
    acknowledged_by UUID REFERENCES users(id),

    -- Indexes
    INDEX idx_escalations_incident_id (incident_id),
    INDEX idx_escalations_time (escalation_time),
    INDEX idx_escalations_to_role (to_role)
);

-- Communication logs
CREATE TABLE incident_communications (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    incident_id UUID NOT NULL REFERENCES incidents(id) ON DELETE CASCADE,

    -- Communication details
    channel VARCHAR(50) NOT NULL, -- 'slack', 'email', 'status_page', 'in_app', 'phone'
    audience VARCHAR(50) NOT NULL, -- 'internal', 'customer', 'executive', 'public'
    subject VARCHAR(500),
    content TEXT NOT NULL,

    -- Status
    status VARCHAR(20) DEFAULT 'sent', -- 'draft', 'sent', 'delivered', 'failed'
    sent_at TIMESTAMP WITH TIME ZONE,

    -- Metadata
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    created_by UUID REFERENCES users(id),

    -- Template reference
    template_name VARCHAR(100),

    -- Indexes
    INDEX idx_communications_incident_id (incident_id),
    INDEX idx_communications_channel (channel),
    INDEX idx_communications_audience (audience),
    INDEX idx_communications_sent_at (sent_at)
);

-- System metrics for incidents
CREATE TABLE incident_metrics (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    incident_id UUID NOT NULL REFERENCES incidents(id) ON DELETE CASCADE,

    -- Metric type and value
    metric_name VARCHAR(100) NOT NULL,
    metric_value DECIMAL(20,4) NOT NULL,

    -- Unit and context
    unit VARCHAR(20),
    context JSONB,

    -- Timestamp
    recorded_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),

    -- Source
    source VARCHAR(100), -- e.g., 'prometheus', 'datadog', 'manual'

    -- Indexes
    INDEX idx_metrics_incident_id (incident_id),
    INDEX idx_metrics_name (metric_name),
    INDEX idx_metrics_recorded_at (recorded_at)
);

-- Incident tags
CREATE TABLE incident_tags (
    incident_id UUID NOT NULL REFERENCES incidents(id) ON DELETE CASCADE,
    tag VARCHAR(100) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),

    PRIMARY KEY (incident_id, tag),
    INDEX idx_tags_incident_id (incident_id),
    INDEX idx_tags_tag (tag)
);

-- On-call schedule
CREATE TYPE on_call_role AS ENUM ('primary', 'secondary', 'backup');

CREATE TABLE on_call_schedule (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    team VARCHAR(100) NOT NULL,
    user_id UUID NOT NULL REFERENCES users(id),
    role on_call_role NOT NULL,
    start_date TIMESTAMP WITH TIME ZONE NOT NULL,
    end_date TIMESTAMP WITH TIME ZONE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),

    CONSTRAINT on_call_date_order CHECK (end_date > start_date),

    INDEX idx_on_call_team (team),
    INDEX idx_on_call_user (user_id),
    INDEX idx_on_call_dates (start_date, end_date)
);

-- Incident SLA targets
CREATE TABLE incident_sla_targets (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    incident_severity incident_severity NOT NULL UNIQUE,
    incident_type incident_type NOT NULL,

    -- Time to detect
    ttd_target_seconds INTEGER,
    ttd_warning_seconds INTEGER,

    -- Time to respond
    ttr_target_seconds INTEGER,
    ttr_warning_seconds INTEGER,

    -- Time to resolve
    mttr_target_seconds INTEGER,
    mttr_warning_seconds INTEGER,

    -- RTO/RPO
    rto_target_seconds INTEGER,
    rpo_target_seconds INTEGER,

    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- Populate default SLA targets
INSERT INTO incident_sla_targets (incident_severity, incident_type,
    ttd_target_seconds, ttd_warning_seconds,
    ttr_target_seconds, ttr_warning_seconds,
    mttr_target_seconds, mttr_warning_seconds,
    rto_target_seconds, rpo_target_seconds) VALUES
    ('P0', 'production', 60, 30, 300, 180, 3600, 1800, 900, 60),
    ('P0', 'business_continuity', 60, 30, 300, 180, 3600, 1800, 900, 60),
    ('P0', 'security', 60, 30, 300, 180, 3600, 1800, 900, 60),
    ('P0', 'customer_support', 60, 30, 300, 180, 3600, 1800, 900, 60),
    ('P1', 'production', 300, 180, 900, 600, 14400, 7200, 1800, 300),
    ('P1', 'business_continuity', 300, 180, 900, 600, 14400, 7200, 1800, 300),
    ('P1', 'security', 300, 180, 900, 600, 14400, 7200, 1800, 300),
    ('P1', 'customer_support', 300, 180, 900, 600, 14400, 7200, 1800, 300),
    ('P2', 'production', 900, 600, 3600, 1800, 86400, 43200, 7200, 900),
    ('P2', 'business_continuity', 900, 600, 3600, 1800, 86400, 43200, 7200, 900),
    ('P2', 'security', 900, 600, 3600, 1800, 86400, 43200, 7200, 900),
    ('P2', 'customer_support', 900, 600, 3600, 1800, 86400, 43200, 7200, 900),
    ('P3', 'production', 86400, 43200, 172800, 86400, 604800, 302400, 28800, 3600),
    ('P3', 'business_continuity', 86400, 43200, 172800, 86400, 604800, 302400, 28800, 3600),
    ('P3', 'security', 86400, 43200, 172800, 86400, 604800, 302400, 28800, 3600),
    ('P3', 'customer_support', 86400, 43200, 172800, 86400, 604800, 302400, 28800, 3600)
ON CONFLICT (incident_severity, incident_type) DO NOTHING;

-- Create function to generate incident number
CREATE OR REPLACE FUNCTION generate_incident_number()
RETURNS VARCHAR AS $$
DECLARE
    year_part VARCHAR(4);
    sequence_num INTEGER;
BEGIN
    year_part := TO_CHAR(NOW(), 'YYYY');
    SELECT COALESCE(MAX(CAST(SUBSTRING(incident_number FROM 12 FOR 5) AS INTEGER)), 0) + 1
    INTO sequence_num
    FROM incidents
    WHERE incident_number LIKE 'INC-' || year_part || '-%';

    RETURN 'INC-' || year_part || '-' || LPAD(sequence_num::TEXT, 5, '0');
END;
$$ LANGUAGE plpgsql;

-- Create trigger to auto-generate incident number
CREATE OR REPLACE FUNCTION set_incident_number()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.incident_number IS NULL THEN
        NEW.incident_number := generate_incident_number();
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_set_incident_number
    BEFORE INSERT ON incidents
    FOR EACH ROW
    WHEN (NEW.incident_number IS NULL)
    EXECUTE FUNCTION set_incident_number();

-- Create function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Apply updated_at trigger to relevant tables
CREATE TRIGGER update_incidents_updated_at
    BEFORE UPDATE ON incidents
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_action_items_updated_at
    BEFORE UPDATE ON incident_action_items
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- Create view for incident summary
CREATE OR REPLACE VIEW incident_summary AS
SELECT
    i.id,
    i.incident_number,
    i.title,
    i.severity,
    i.status,
    i.incident_type,
    i.customers_affected,
    i.percentage_affected,
    i.detected_at,
    i.acknowledged_at,
    i.resolved_at,
    i.closed_at,
    i.time_to_detect_seconds,
    i.time_to_respond_seconds,
    i.time_to_resolve_seconds,
    i.incident_commander_id,
    i.war_room_channel,
    i.status_page_url,
    u1.email AS incident_commander_email,
    u1.full_name AS incident_commander_name,
    COUNT(DISTINCT ie.id) AS event_count,
    COUNT(DISTINCT ai.id) AS action_item_count,
    COUNT(DISTINCT CASE WHEN ai.status != 'completed' THEN ai.id END) AS open_action_items,
    MAX(ie.created_at) AS last_event_at
FROM incidents i
LEFT JOIN users u1 ON i.incident_commander_id = u1.id
LEFT JOIN incident_events ie ON i.id = ie.incident_id
LEFT JOIN incident_action_items ai ON i.id = ai.incident_id
GROUP BY i.id, u1.email, u1.full_name;

-- Grant permissions (adjust as needed for your setup)
-- GRANT SELECT, INSERT, UPDATE ON ALL TABLES IN SCHEMA public TO incident_app;
-- GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO incident_app;
