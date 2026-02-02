-- Phase 16.2: Core Analytics Dashboard Schema
-- Database: PostgreSQL for dashboard metadata

-- Store dashboard configurations
CREATE TABLE IF NOT EXISTS dashboards (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(255) NOT NULL,
    description TEXT,
    dashboard_type VARCHAR(50), -- 'executive', 'parts', 'search', 'funnel', 'vendor', 'financial'
    owner_id VARCHAR(255) NOT NULL,
    config JSONB, -- widgets, layout, filters
    is_template BOOLEAN DEFAULT false,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_dashboards_owner ON dashboards(owner_id);
CREATE INDEX idx_dashboards_type ON dashboards(dashboard_type);
CREATE INDEX idx_dashboards_template ON dashboards(is_template) WHERE is_template = true;

-- Store dashboard-to-user sharing
CREATE TABLE IF NOT EXISTS dashboard_shares (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    dashboard_id UUID NOT NULL REFERENCES dashboards(id) ON DELETE CASCADE,
    shared_with_user_id VARCHAR(255),
    shared_with_team_id VARCHAR(255),
    permission VARCHAR(50) NOT NULL DEFAULT 'view', -- 'view', 'edit'
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT either_user_or_team CHECK (
      (shared_with_user_id IS NOT NULL AND shared_with_team_id IS NULL) OR
      (shared_with_user_id IS NULL AND shared_with_team_id IS NOT NULL)
    )
);

CREATE INDEX idx_dashboard_shares_dashboard ON dashboard_shares(dashboard_id);
CREATE INDEX idx_dashboard_shares_user ON dashboard_shares(shared_with_user_id);
CREATE INDEX idx_dashboard_shares_team ON dashboard_shares(shared_with_team_id);

-- Store user's saved dashboard views
CREATE TABLE IF NOT EXISTS user_dashboard_views (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id VARCHAR(255) NOT NULL,
    dashboard_id UUID NOT NULL REFERENCES dashboards(id) ON DELETE CASCADE,
    saved_filters JSONB,
    saved_layout JSONB,
    is_default BOOLEAN DEFAULT false,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(user_id, dashboard_id)
);

CREATE INDEX idx_user_dashboard_views_user ON user_dashboard_views(user_id);
CREATE INDEX idx_user_dashboard_views_dashboard ON user_dashboard_views(dashboard_id);
CREATE INDEX idx_user_dashboard_views_default ON user_dashboard_views(is_default) WHERE is_default = true;

-- Scheduled reports
CREATE TABLE IF NOT EXISTS scheduled_reports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    dashboard_id UUID NOT NULL REFERENCES dashboards(id) ON DELETE CASCADE,
    created_by_user_id VARCHAR(255) NOT NULL,
    frequency VARCHAR(50) NOT NULL, -- 'daily', 'weekly', 'monthly'
    delivery_emails TEXT[],
    delivery_slack_channels TEXT[],
    widget_ids UUID[],
    is_active BOOLEAN DEFAULT true,
    next_send_at TIMESTAMP,
    last_sent_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_scheduled_reports_dashboard ON scheduled_reports(dashboard_id);
CREATE INDEX idx_scheduled_reports_active ON scheduled_reports(is_active) WHERE is_active = true;
CREATE INDEX idx_scheduled_reports_next_send ON scheduled_reports(next_send_at) WHERE is_active = true;

-- KPI alerts
CREATE TABLE IF NOT EXISTS kpi_alerts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    created_by_user_id VARCHAR(255) NOT NULL,
    metric_key VARCHAR(255) NOT NULL,
    condition VARCHAR(10) NOT NULL, -- '>', '<', '>=', '<=', '=='
    threshold NUMERIC NOT NULL,
    notify_via VARCHAR(50)[] NOT NULL DEFAULT ARRAY['email'], -- ['email', 'slack', 'in_app']
    is_active BOOLEAN DEFAULT true,
    last_triggered_at TIMESTAMP,
    trigger_count INTEGER DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_kpi_alerts_user ON kpi_alerts(created_by_user_id);
CREATE INDEX idx_kpi_alerts_metric ON kpi_alerts(metric_key);
CREATE INDEX idx_kpi_alerts_active ON kpi_alerts(is_active) WHERE is_active = true;

-- Audit log for dashboard access
CREATE TABLE IF NOT EXISTS dashboard_audit_log (
    id BIGSERIAL PRIMARY KEY,
    user_id VARCHAR(255) NOT NULL,
    dashboard_id UUID NOT NULL,
    action VARCHAR(50) NOT NULL, -- 'view', 'export', 'edit', 'delete', 'share', 'create'
    action_details JSONB,
    ip_address INET,
    user_agent TEXT,
    accessed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_dashboard_audit_user ON dashboard_audit_log(user_id);
CREATE INDEX idx_dashboard_audit_dashboard ON dashboard_audit_log(dashboard_id);
CREATE INDEX idx_dashboard_audit_accessed ON dashboard_audit_log(accessed_at);
CREATE INDEX idx_dashboard_audit_action ON dashboard_audit_log(action);

-- Update trigger for updated_at
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_dashboards_updated_at BEFORE UPDATE ON dashboards
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_user_dashboard_views_updated_at BEFORE UPDATE ON user_dashboard_views
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_scheduled_reports_updated_at BEFORE UPDATE ON scheduled_reports
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_kpi_alerts_updated_at BEFORE UPDATE ON kpi_alerts
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
