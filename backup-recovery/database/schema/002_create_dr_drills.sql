-- Disaster Recovery drills tracking table
-- Records all DR drill activities and results

CREATE TABLE IF NOT EXISTS dr_drills (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    drill_name VARCHAR(255) NOT NULL,
    drill_type VARCHAR(50) NOT NULL CHECK (drill_type IN ('database_failover', 'cache_failover', 'api_failure', 'region_failover', 'pitr_recovery', 'full_dr_simulation', 'component_failure', 'data_corruption')),
    drill_category VARCHAR(50) NOT NULL CHECK (drill_category IN ('single_component', 'multi_component', 'region', 'data_recovery', 'business_continuity')),
    scheduled_date DATE NOT NULL,
    scheduled_time TIME,
    actual_date DATE,
    actual_start_time TIMESTAMP WITH TIME ZONE,
    actual_end_time TIMESTAMP WITH TIME ZONE,
    
    -- RTO/RPO targets
    rto_target_seconds INTEGER NOT NULL,
    rto_actual_seconds INTEGER,
    rpo_target_seconds INTEGER NOT NULL,
    rpo_actual_seconds INTEGER,
    
    -- Status
    status VARCHAR(50) NOT NULL CHECK (status IN ('scheduled', 'in_progress', 'passed', 'failed', 'cancelled', 'rescheduled')),
    
    -- Participants
    initiator_id UUID,
    initiator_name VARCHAR(255),
    team_members JSONB DEFAULT '[]',
    
    -- Pre-drill information
    pre_drill_checklist JSONB DEFAULT '[]',
    pre_drill_notes TEXT,
    
    -- Drill details
    scenario_description TEXT,
    trigger_conditions TEXT,
    expected_outcome TEXT,
    actual_outcome TEXT,
    
    -- Results
    rto_compliance BOOLEAN,
    rpo_compliance BOOLEAN,
    data_loss_bytes BIGINT,
    success_criteria_met BOOLEAN,
    
    -- Findings and improvements
    findings TEXT,
    issues_encountered JSONB DEFAULT '[]',
    lessons_learned TEXT,
    corrective_actions JSONB DEFAULT '[]',
    
    -- Team feedback
    team_feedback TEXT,
    participant_satisfaction INTEGER CHECK (participant_satisfaction BETWEEN 1 AND 5),
    
    -- Documentation
    screenshots JSONB DEFAULT '[],
    recordings JSONB DEFAULT '[],
    documentation_link VARCHAR(500),
    
    -- Post-drill review
    post_mortem_date DATE,
    post_mortem_attendees JSONB DEFAULT '[],
    post_mortem_notes TEXT,
    
    -- Related resources
    runbook_version VARCHAR(50),
    runbook_updated BOOLEAN DEFAULT FALSE,
    
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Indexes for dr_drills
CREATE INDEX IF NOT EXISTS idx_dr_drills_drill_type ON dr_drills(drill_type);
CREATE INDEX IF NOT EXISTS idx_dr_drills_status ON dr_drills(status);
CREATE INDEX IF NOT EXISTS idx_dr_drills_scheduled_date ON dr_drills(scheduled_date);
CREATE INDEX IF NOT EXISTS idx_dr_drills_actual_date ON dr_drills(actual_date DESC);

-- Function to calculate drill duration
CREATE OR REPLACE FUNCTION calculate_drill_duration()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.actual_start_time IS NOT NULL AND NEW.actual_end_time IS NOT NULL THEN
        NEW.rto_actual_seconds := EXTRACT(EPOCH FROM (NEW.actual_end_time - NEW.actual_start_time))::INTEGER;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger for drill duration calculation
DROP TRIGGER IF EXISTS trigger_calculate_drill_duration ON dr_drills;
CREATE TRIGGER trigger_calculate_drill_duration
    BEFORE UPDATE ON dr_drills
    FOR EACH ROW
    EXECUTE FUNCTION calculate_drill_duration();
