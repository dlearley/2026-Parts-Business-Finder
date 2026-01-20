-- Recovery procedures execution log table
-- Tracks all recovery procedure executions for compliance and analysis

CREATE TABLE IF NOT EXISTS recovery_procedures (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    procedure_name VARCHAR(255) NOT NULL,
    procedure_version VARCHAR(50),
    procedure_category VARCHAR(100) NOT NULL CHECK (procedure_category IN ('backup_restore', 'failover', 'pitr', 'rollback', 'rollback_validation', 'data_recovery', 'service_recovery')),
    
    -- Execution information
    execution_id VARCHAR(100) NOT NULL UNIQUE,
    execution_date TIMESTAMP WITH TIME ZONE NOT NULL,
    
    -- Initiator
    initiated_by UUID,
    initiated_by_name VARCHAR(255),
    initiated_by_type VARCHAR(50) CHECK (initiated_by_type IN ('automated', 'manual', 'scheduled', 'drill')),
    
    -- Target
    target_component VARCHAR(100) NOT NULL,
    target_database VARCHAR(100),
    target_server VARCHAR(255),
    target_environment VARCHAR(50) CHECK (target_environment IN ('production', 'staging', 'development', 'dr')),
    
    -- Recovery point (for PITR)
    recovery_point_time TIMESTAMP WITH TIME ZONE,
    recovery_point_type VARCHAR(50) CHECK (recovery_point_type IN ('full_backup', 'incremental_backup', 'wal_timestamp', 'snapshot', 'last_known_good')),
    related_backup_id UUID,
    
    -- Timing
    procedure_start_time TIMESTAMP WITH TIME ZONE NOT NULL,
    procedure_end_time TIMESTAMP WITH TIME ZONE,
    duration_seconds INTEGER,
    
    -- Status
    status VARCHAR(50) NOT NULL CHECK (status IN ('initiated', 'in_progress', 'paused', 'success', 'failed', 'partial', 'rolled_back', 'cancelled')),
    
    -- Validation
    validation_status VARCHAR(50) CHECK (validation_status IN ('pending', 'passed', 'failed', 'not_required')),
    validation_start_time TIMESTAMP WITH TIME ZONE,
    validation_end_time TIMESTAMP WITH TIME ZONE,
    validation_duration_seconds INTEGER,
    validation_tests JSONB DEFAULT '[],
    validation_results JSONB DEFAULT '[],
    data_integrity_check BOOLEAN DEFAULT FALSE,
    data_integrity_result VARCHAR(50),
    performance_benchmark_result VARCHAR(50),
    
    -- Steps executed
    steps_planned JSONB DEFAULT '[],
    steps_executed JSONB DEFAULT '[],
    steps_succeeded JSONB DEFAULT '[],
    steps_failed JSONB DEFAULT '[],
    steps_skipped JSONB DEFAULT '[],
    current_step INTEGER,
    
    -- Rollback information
    rollback_performed BOOLEAN DEFAULT FALSE,
    rollback_reason TEXT,
    rollback_start_time TIMESTAMP WITH TIME ZONE,
    rollback_end_time TIMESTAMP WITH TIME ZONE,
    rollback_success BOOLEAN,
    
    -- Output
    output_database VARCHAR(100),
    output_location VARCHAR(500),
    restored_records_count BIGINT,
    
    -- Error handling
    error_occurred BOOLEAN DEFAULT FALSE,
    error_message TEXT,
    error_code VARCHAR(100),
    error_details JSONB,
    error_recovery_attempted BOOLEAN DEFAULT FALSE,
    error_recovery_action TEXT,
    
    -- Notes and documentation
    notes TEXT,
    screenshots JSONB DEFAULT '[],
    logs JSONB DEFAULT '[],
    documentation_link VARCHAR(500),
    
    -- Impact
    impact_assessment TEXT,
    service_downtime_seconds INTEGER,
    user_impact TEXT,
    
    -- Follow-up
    follow_up_required BOOLEAN DEFAULT FALSE,
    follow_up_actions JSONB DEFAULT '[],
    follow_up_deadline DATE,
    
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Indexes for recovery_procedures
CREATE INDEX IF NOT EXISTS idx_recovery_procedures_execution_id ON recovery_procedures(execution_id);
CREATE INDEX IF NOT EXISTS idx_recovery_procedures_procedure_name ON recovery_procedures(procedure_name);
CREATE INDEX IF NOT EXISTS idx_recovery_procedures_target_component ON recovery_procedures(target_component);
CREATE INDEX IF NOT EXISTS idx_recovery_procedures_status ON recovery_procedures(status);
CREATE INDEX IF NOT EXISTS idx_recovery_procedures_execution_date ON recovery_procedures(execution_date DESC);
CREATE INDEX IF NOT EXISTS idx_recovery_procedures_initiated_by ON recovery_procedures(initiated_by);

-- Function to calculate procedure duration
CREATE OR REPLACE FUNCTION calculate_procedure_duration()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.procedure_end_time IS NOT NULL THEN
        NEW.duration_seconds := EXTRACT(EPOCH FROM (NEW.procedure_end_time - NEW.procedure_start_time))::INTEGER;
    END IF;
    
    IF NEW.validation_end_time IS NOT NULL AND NEW.validation_start_time IS NOT NULL THEN
        NEW.validation_duration_seconds := EXTRACT(EPOCH FROM (NEW.validation_end_time - NEW.validation_start_time))::INTEGER;
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger for duration calculation
DROP TRIGGER IF EXISTS trigger_calculate_procedure_duration ON recovery_procedures;
CREATE TRIGGER trigger_calculate_procedure_duration
    BEFORE UPDATE ON recovery_procedures
    FOR EACH ROW
    EXECUTE FUNCTION calculate_procedure_duration();
