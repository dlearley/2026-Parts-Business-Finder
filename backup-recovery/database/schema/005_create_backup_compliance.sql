-- Backup compliance and audit trail table
-- Tracks compliance status and audit information for backup operations

CREATE TABLE IF NOT EXISTS backup_compliance (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    audit_date DATE NOT NULL,
    audit_period_start DATE,
    audit_period_end DATE,
    
    -- Backup statistics
    backup_count INTEGER,
    backup_success_count INTEGER,
    backup_failed_count INTEGER,
    backup_success_rate NUMERIC(5, 2),
    backup_size_total_bytes BIGINT,
    backup_size_avg_bytes BIGINT,
    backup_duration_avg_seconds INTEGER,
    backup_duration_max_seconds INTEGER,
    
    -- Retention compliance
    backup_retention_compliant BOOLEAN,
    expired_backups_deleted INTEGER,
    expired_backups_retained INTEGER,
    retention_violations JSONB DEFAULT '[],
    
    -- Validation statistics
    validation_count INTEGER,
    validation_success_count INTEGER,
    validation_failed_count INTEGER,
    restore_test_completion_rate NUMERIC(5, 2),
    last_restore_test_date DATE,
    restore_test_success_rate NUMERIC(5, 2),
    restore_test_duration_avg_seconds INTEGER,
    
    -- RTO/RPO compliance
    rto_target_seconds INTEGER,
    rto_actual_avg_seconds INTEGER,
    rto_compliance BOOLEAN,
    rpo_target_seconds INTEGER,
    rpo_actual_avg_seconds INTEGER,
    rpo_compliance BOOLEAN,
    
    -- SLA compliance
    backup_sla_met_count INTEGER,
    backup_sla_missed_count INTEGER,
    backup_sla_compliance_rate NUMERIC(5, 2),
    recovery_sla_met_count INTEGER,
    recovery_sla_missed_count INTEGER,
    recovery_sla_compliance_rate NUMERIC(5, 2),
    
    -- Encryption and security
    encryption_compliant BOOLEAN,
    encryption_algorithm VARCHAR(50),
    access_control_compliant BOOLEAN,
    audit_log_compliant BOOLEAN,
    
    -- Storage compliance
    storage_utilization_bytes BIGINT,
    storage_limit_bytes BIGINT,
    storage_utilization_percent NUMERIC(5, 2),
    storage_compliant BOOLEAN,
    storage_near_limit BOOLEAN DEFAULT FALSE,
    
    -- Findings
    findings TEXT,
    critical_findings JSONB DEFAULT '[],
    warning_findings JSONB DEFAULT '[],
    info_findings JSONB DEFAULT '[],
    
    -- Remediation
    remediation_actions JSONB DEFAULT '[],
    remediation_completed_count INTEGER,
    remediation_pending_count INTEGER,
    remediation_overdue_count INTEGER,
    remediation_deadline DATE,
    
    -- Auditor information
    auditor_name VARCHAR(255),
    auditor_role VARCHAR(100),
    auditor_signature VARCHAR(500),
    
    -- Approval workflow
    reviewed_by UUID,
    reviewed_by_name VARCHAR(255),
    review_date TIMESTAMP WITH TIME ZONE,
    review_status VARCHAR(50) CHECK (review_status IN ('pending', 'in_review', 'approved', 'rejected', 'requires_revision')),
    review_comments TEXT,
    approved_by UUID,
    approved_by_name VARCHAR(255),
    approval_date TIMESTAMP WITH TIME ZONE,
    approval_signature VARCHAR(500),
    
    -- Report generation
    report_generated BOOLEAN DEFAULT FALSE,
    report_generated_at TIMESTAMP WITH TIME ZONE,
    report_location VARCHAR(500),
    report_format VARCHAR(20) CHECK (report_format IN ('pdf', 'html', 'json', 'csv')),
    
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Indexes for backup_compliance
CREATE INDEX IF NOT EXISTS idx_backup_compliance_audit_date ON backup_compliance(audit_date DESC);
CREATE INDEX IF NOT EXISTS idx_backup_compliance_review_status ON backup_compliance(review_status);
CREATE INDEX IF NOT EXISTS idx_backup_compliance_auditor ON backup_compliance(auditor_name);

-- Function to calculate success rates
CREATE OR REPLACE FUNCTION calculate_compliance_rates()
RETURNS TRIGGER AS $$
BEGIN
    -- Calculate backup success rate
    IF NEW.backup_count IS NOT NULL AND NEW.backup_count > 0 THEN
        NEW.backup_success_rate := (NEW.backup_success_count::NUMERIC / New.backup_count) * 100;
    END IF;
    
    -- Calculate restore test completion rate
    IF NEW.validation_count IS NOT NULL AND New.validation_count > 0 THEN
        NEW.restore_test_completion_rate := (NEW.validation_success_count::NUMERIC / New.validation_count) * 100;
    END IF;
    
    -- Calculate SLA compliance rates
    IF New.backup_sla_met_count IS NOT NULL AND New.backup_sla_missed_count IS NOT NULL THEN
        IF (New.backup_sla_met_count + New.backup_sla_missed_count) > 0 THEN
            New.backup_sla_compliance_rate := (New.backup_sla_met_count::NUMERIC / (New.backup_sla_met_count + New.backup_sla_missed_count)) * 100;
        END IF;
    END IF;
    
    -- Calculate storage utilization percent
    IF New.storage_utilization_bytes IS NOT NULL AND New.storage_limit_bytes IS NOT NULL AND New.storage_limit_bytes > 0 THEN
        New.storage_utilization_percent := (New.storage_utilization_bytes::NUMERIC / New.storage_limit_bytes) * 100;
        New.storage_near_limit := New.storage_utilization_percent > 80;
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_calculate_compliance_rates ON backup_compliance;
CREATE TRIGGER trigger_calculate_compliance_rates
    BEFORE UPDATE ON backup_compliance
    FOR EACH ROW
    EXECUTE FUNCTION calculate_compliance_rates();

-- Unique constraint for daily audit
DROP INDEX IF EXISTS idx_backup_compliance_daily_unique;
CREATE UNIQUE INDEX idx_backup_compliance_daily_unique
    ON backup_compliance(audit_date);
