-- Failover events tracking table
-- Records all failover events for analysis and compliance

CREATE TABLE IF NOT EXISTS failover_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id VARCHAR(50) NOT NULL UNIQUE,
    component VARCHAR(100) NOT NULL CHECK (component IN ('database', 'cache', 'api', 'region', 'load_balancer', 'elasticache', 'rds', 'application')),
    component_id VARCHAR(255),
    component_name VARCHAR(255),
    trigger_type VARCHAR(50) NOT NULL CHECK (trigger_type IN ('automatic', 'manual', 'simulated')),
    trigger_reason VARCHAR(255),
    trigger_health_check_failed BOOLEAN DEFAULT FALSE,
    trigger_replication_failure BOOLEAN DEFAULT FALSE,
    trigger_maintenance BOOLEAN DEFAULT FALSE,
    trigger_manual_intervention BOOLEAN DEFAULT FALSE,
    
    -- Timing
    incident_detected_time TIMESTAMP WITH TIME ZONE NOT NULL,
    failover_initiated_time TIMESTAMP WITH TIME ZONE,
    failover_completed_time TIMESTAMP WITH TIME ZONE,
    service_restored_time TIMESTAMP WITH TIME ZONE,
    incident_resolved_time TIMESTAMP WITH TIME ZONE,
    
    -- Duration calculations
    detection_duration_seconds INTEGER,
    failover_duration_seconds INTEGER,
    recovery_duration_seconds INTEGER,
    total_downtime_seconds INTEGER,
    
    -- Status
    success BOOLEAN,
    partial_failure BOOLEAN,
    rollback_performed BOOLEAN DEFAULT FALSE,
    
    -- Impact assessment
    impact_summary TEXT,
    affected_services JSONB DEFAULT '[],
    affected_users_count INTEGER,
    data_loss_detected BOOLEAN DEFAULT FALSE,
    data_loss_bytes BIGINT,
    
    -- Technical details
    primary_region VARCHAR(50),
    target_region VARCHAR(50),
    source_availability_zone VARCHAR(50),
    target_availability_zone VARCHAR(50),
    technical_details JSONB DEFAULT '{}',
    
    -- Root cause analysis
    root_cause TEXT,
    root_cause_category VARCHAR(100),
    contributing_factors JSONB DEFAULT '[],
    
    -- Recovery steps
    recovery_steps TEXT,
    recovery_actions JSONB DEFAULT '[],
    manual_intervention_required BOOLEAN DEFAULT FALSE,
    manual_actions_taken TEXT,
    
    -- Post-incident
    post_mortem_required BOOLEAN DEFAULT FALSE,
    post_mortem_completed BOOLEAN DEFAULT FALSE,
    post_mortem_date DATE,
    lessons_learned TEXT,
    
    -- Validation
    data_integrity_verified BOOLEAN DEFAULT FALSE,
    replication_status VARCHAR(50),
    connections_verified BOOLEAN DEFAULT FALSE,
    query_performance_verified BOOLEAN DEFAULT FALSE,
    
    -- Related records
    related_backup_id UUID,
    related_drill_id UUID,
    related_incident_id VARCHAR(100),
    
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Indexes for failover_events
CREATE INDEX IF NOT EXISTS idx_failover_events_event_id ON failover_events(event_id);
CREATE INDEX IF NOT EXISTS idx_failover_events_component ON failover_events(component);
CREATE INDEX IF NOT EXISTS idx_failover_events_trigger_type ON failover_events(trigger_type);
CREATE INDEX IF NOT EXISTS idx_failover_events_incident_time ON failover_events(incident_detected_time DESC);
CREATE INDEX IF NOT EXISTS idx_failover_events_status ON failover_events(success);

-- Function to generate event ID
CREATE OR REPLACE FUNCTION generate_failover_event_id()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.event_id IS NULL THEN
        NEW.event_id := 'FO-' || TO_CHAR(CURRENT_TIMESTAMP, 'YYYYMMDD-HH24MISS') || '-' || LEFT(MD5(RANDOM()::TEXT), 6);
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger for event ID generation
DROP TRIGGER IF EXISTS trigger_generate_failover_event_id ON failover_events;
CREATE TRIGGER trigger_generate_failover_event_id
    BEFORE INSERT ON failover_events
    FOR EACH ROW
    EXECUTE FUNCTION generate_failover_event_id();

-- Function to calculate durations
CREATE OR REPLACE FUNCTION calculate_failover_durations()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.failover_initiated_time IS NOT NULL THEN
        NEW.detection_duration_seconds := EXTRACT(EPOCH FROM (NEW.failover_initiated_time - NEW.incident_detected_time))::INTEGER;
    END IF;
    
    IF NEW.failover_completed_time IS NOT NULL AND NEW.failover_initiated_time IS NOT NULL THEN
        NEW.failover_duration_seconds := EXTRACT(EPOCH FROM (NEW.failover_completed_time - NEW.failover_initiated_time))::INTEGER;
    END IF;
    
    IF NEW.incident_resolved_time IS NOT NULL AND NEW.incident_detected_time IS NOT NULL THEN
        NEW.total_downtime_seconds := EXTRACT(EPOCH FROM (NEW.incident_resolved_time - NEW.incident_detected_time))::INTEGER;
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_calculate_failover_durations ON failover_events;
CREATE TRIGGER trigger_calculate_failover_durations
    BEFORE UPDATE ON failover_events
    FOR EACH ROW
    EXECUTE FUNCTION calculate_failover_durations();
