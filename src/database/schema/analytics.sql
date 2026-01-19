-- Enable TimescaleDB extension
CREATE EXTENSION IF NOT EXISTS timescaledb;

-- =====================================================
-- CORE ANALYTICS TABLES
-- =====================================================

-- Users table (if not exists, references main app users)
CREATE TABLE IF NOT EXISTS analytics_users (
    user_id UUID PRIMARY KEY,
    role VARCHAR(50) NOT NULL CHECK (role IN ('admin', 'dealer', 'supplier', 'viewer')),
    organization_id UUID,
    email VARCHAR(255) NOT NULL,
    first_name VARCHAR(100),
    last_name VARCHAR(100),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    is_active BOOLEAN DEFAULT true
);

-- Organizations table
CREATE TABLE IF NOT EXISTS organizations (
    organization_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(255) NOT NULL,
    type VARCHAR(50) NOT NULL CHECK (type IN ('dealership', 'supplier', 'other')),
    tier VARCHAR(20) DEFAULT 'basic',
    settings JSONB DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- =====================================================
-- EVENT TRACKING
-- =====================================================

-- Main events table (hypertable for time-series data)
CREATE TABLE IF NOT EXISTS analytics_events (
    event_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_type VARCHAR(100) NOT NULL,
    user_id UUID,
    session_id UUID,
    properties JSONB DEFAULT '{}',
    context JSONB DEFAULT '{}',
    ip_address INET,
    user_agent TEXT,
    timestamp TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    processed BOOLEAN DEFAULT false
);

-- Convert events to hypertable for time-series optimization
SELECT create_hypertable('analytics_events', 'timestamp', if_not_exists => TRUE);

-- Indexes for events
CREATE INDEX IF NOT EXISTS idx_events_type ON analytics_events(event_type);
CREATE INDEX IF NOT EXISTS idx_events_user_id ON analytics_events(user_id);
CREATE INDEX IF NOT EXISTS idx_events_session_id ON analytics_events(session_id);
CREATE INDEX IF NOT EXISTS idx_events_timestamp ON analytics_events(timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_events_processed ON analytics_events(processed);
CREATE INDEX IF NOT EXISTS idx_events_properties ON analytics_events USING GIN(properties);
CREATE INDEX IF NOT EXISTS idx_events_context ON analytics_events USING GIN(context);

-- User sessions
CREATE TABLE IF NOT EXISTS user_sessions (
    session_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID,
    ip_address INET,
    user_agent TEXT,
    referrer TEXT,
    landing_page TEXT,
    exit_page TEXT,
    page_views INTEGER DEFAULT 0,
    duration_seconds INTEGER,
    start_time TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    end_time TIMESTAMP WITH TIME ZONE,
    device_type VARCHAR(50),
    browser VARCHAR(100),
    os VARCHAR(100),
    location_country VARCHAR(100),
    location_region VARCHAR(100),
    location_city VARCHAR(100),
    properties JSONB DEFAULT '{}'
);

CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON user_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_start_time ON user_sessions(start_time DESC);

-- =====================================================
-- METRICS & KPIs
-- =====================================================

-- Metrics snapshots (time-series)
CREATE TABLE IF NOT EXISTS metrics_snapshots (
    snapshot_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    metric_key VARCHAR(200) NOT NULL,
    metric_value DOUBLE PRECISION NOT NULL,
    dimension_values JSONB NOT NULL DEFAULT '{}',
    tags JSONB DEFAULT '{}',
    timestamp TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    organization_id UUID,
    user_id UUID
);

SELECT create_hypertable('metrics_snapshots', 'timestamp', if_not_exists => TRUE);

CREATE INDEX IF NOT EXISTS idx_metrics_key ON metrics_snapshots(metric_key);
CREATE INDEX IF NOT EXISTS idx_metrics_timestamp ON metrics_snapshots(timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_metrics_dimensions ON metrics_snapshots USING GIN(dimension_values);
CREATE INDEX IF NOT EXISTS idx_metrics_org ON metrics_snapshots(organization_id);
CREATE INDEX IF NOT EXISTS idx_metrics_user ON metrics_snapshots(user_id);

-- Pre-aggregated metrics for common queries
CREATE TABLE IF NOT EXISTS metrics_aggregates (
    aggregate_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    metric_key VARCHAR(200) NOT NULL,
    aggregation_type VARCHAR(20) NOT NULL CHECK (aggregation_type IN ('sum', 'avg', 'count', 'min', 'max')),
    dimension_values JSONB NOT NULL DEFAULT '{}',
    time_bucket TEXT NOT NULL,
    start_time TIMESTAMP WITH TIME ZONE NOT NULL,
    end_time TIMESTAMP WITH TIME ZONE NOT NULL,
    value DOUBLE PRECISION NOT NULL,
    count INTEGER NOT NULL,
    last_updated TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_aggregates_unique ON metrics_aggregates(metric_key, aggregation_type, dimension_values, time_bucket, start_time, end_time);
CREATE INDEX IF NOT EXISTS idx_aggregates_key_time ON metrics_aggregates(metric_key, start_time DESC);

-- =====================================================
-- DASHBOARDS
-- =====================================================

-- Dashboards
CREATE TABLE IF NOT EXISTS dashboards (
    dashboard_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(255) NOT NULL,
    description TEXT,
    template_type VARCHAR(50) CHECK (template_type IN ('executive', 'dealer', 'supplier', 'admin', 'custom')),
    owner_id UUID NOT NULL,
    is_public BOOLEAN DEFAULT false,
    is_template BOOLEAN DEFAULT false,
    layout JSONB DEFAULT '[]',
    settings JSONB DEFAULT '{}',
    refresh_interval_seconds INTEGER DEFAULT 300,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    FOREIGN KEY (owner_id) REFERENCES analytics_users(user_id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_dashboards_owner ON dashboards(owner_id);
CREATE INDEX IF NOT EXISTS idx_dashboards_template ON dashboards(template_type);

-- Dashboard widgets
CREATE TABLE IF NOT EXISTS dashboard_widgets (
    widget_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    dashboard_id UUID NOT NULL,
    widget_type VARCHAR(50) NOT NULL CHECK (widget_type IN ('kpi_card', 'line_chart', 'bar_chart', 'pie_chart', 'heatmap', 'table', 'funnel', 'cohort')),
    title VARCHAR(255),
    position_x INTEGER NOT NULL DEFAULT 0,
    position_y INTEGER NOT NULL DEFAULT 0,
    width INTEGER NOT NULL DEFAULT 4,
    height INTEGER NOT NULL DEFAULT 3,
    config JSONB NOT NULL DEFAULT '{}',
    query_config JSONB NOT NULL DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    FOREIGN KEY (dashboard_id) REFERENCES dashboards(dashboard_id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_widgets_dashboard ON dashboard_widgets(dashboard_id);

-- =====================================================
-- FUNNEL ANALYSIS
-- =====================================================

-- Funnels
CREATE TABLE IF NOT EXISTS funnels (
    funnel_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(255) NOT NULL,
    description TEXT,
    steps JSONB NOT NULL DEFAULT '[]',
    window_days INTEGER DEFAULT 30,
    created_by UUID NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_funnels_created_by ON funnels(created_by);

-- Funnel step completion tracking
CREATE TABLE IF NOT EXISTS funnel_completions (
    completion_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    funnel_id UUID NOT NULL,
    user_id UUID,
    session_id UUID,
    step_index INTEGER NOT NULL,
    step_event_type VARCHAR(100) NOT NULL,
    completed_at TIMESTAMP WITH TIME ZONE NOT NULL,
    duration_seconds INTEGER,
    properties JSONB DEFAULT '{}',
    FOREIGN KEY (funnel_id) REFERENCES funnels(funnel_id) ON DELETE CASCADE
);

SELECT create_hypertable('funnel_completions', 'completed_at', if_not_exists => TRUE);

CREATE INDEX IF NOT EXISTS idx_funnel_completions_funnel ON funnel_completions(funnel_id);
CREATE INDEX IF NOT EXISTS idx_funnel_completions_user ON funnel_completions(user_id);
CREATE INDEX IF NOT EXISTS idx_funnel_completions_step ON funnel_completions(funnel_id, step_index);

-- =====================================================
-- COHORT ANALYSIS
-- =====================================================

-- Cohorts
CREATE TABLE IF NOT EXISTS cohorts (
    cohort_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(255) NOT NULL,
    definition JSONB NOT NULL DEFAULT '{}',
    cohort_date DATE NOT NULL,
    created_by UUID NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_cohorts_date ON cohorts(cohort_date DESC);

-- Cohort members
CREATE TABLE IF NOT EXISTS cohort_members (
    member_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    cohort_id UUID NOT NULL,
    user_id UUID NOT NULL,
    joined_at TIMESTAMP WITH TIME ZONE NOT NULL,
    properties JSONB DEFAULT '{}',
    FOREIGN KEY (cohort_id) REFERENCES cohorts(cohort_id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_cohort_members_cohort ON cohort_members(cohort_id);
CREATE INDEX IF NOT EXISTS idx_cohort_members_user ON cohort_members(user_id);

-- Cohort activity tracking
CREATE TABLE IF NOT EXISTS cohort_activity (
    activity_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    cohort_id UUID NOT NULL,
    user_id UUID NOT NULL,
    activity_date DATE NOT NULL,
    activities_count INTEGER DEFAULT 0,
    properties JSONB DEFAULT '{}',
    FOREIGN KEY (cohort_id) REFERENCES cohorts(cohort_id) ON DELETE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_cohort_activity_unique ON cohort_activity(cohort_id, user_id, activity_date);
CREATE INDEX IF NOT EXISTS idx_cohort_activity_date ON cohort_activity(activity_date);

-- =====================================================
-- REPORTS
-- =====================================================

-- Reports
CREATE TABLE IF NOT EXISTS reports (
    report_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(255) NOT NULL,
    description TEXT,
    query_config JSONB NOT NULL DEFAULT '{}',
    schedule_config JSONB DEFAULT '{}',
    delivery_method VARCHAR(20) CHECK (delivery_method IN ('email', 'webhook', 'manual')),
    delivery_config JSONB DEFAULT '{}',
    created_by UUID NOT NULL,
    last_run_at TIMESTAMP WITH TIME ZONE,
    next_run_at TIMESTAMP WITH TIME ZONE,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_reports_created_by ON reports(created_by);
CREATE INDEX IF NOT EXISTS idx_reports_active ON reports(is_active, next_run_at);

-- Report history
CREATE TABLE IF NOT EXISTS report_history (
    history_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    report_id UUID NOT NULL,
    run_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    status VARCHAR(20) NOT NULL CHECK (status IN ('success', 'failed', 'running')),
    result_url TEXT,
    record_count INTEGER,
    error_message TEXT,
    duration_seconds INTEGER,
    FOREIGN KEY (report_id) REFERENCES reports(report_id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_report_history_report ON report_history(report_id, run_at DESC);

-- =====================================================
-- ALERTS & ANOMALY DETECTION
-- =====================================================

-- Alert rules
CREATE TABLE IF NOT EXISTS alert_rules (
    alert_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(255) NOT NULL,
    description TEXT,
    metric_key VARCHAR(200) NOT NULL,
    rule_type VARCHAR(50) NOT NULL CHECK (rule_type IN ('threshold', 'percent_change', 'anomaly_detection', 'custom')),
    condition_config JSONB NOT NULL DEFAULT '{}',
    severity VARCHAR(20) NOT NULL CHECK (severity IN ('info', 'warning', 'critical')),
    notification_channels JSONB NOT NULL DEFAULT '[]',
    created_by UUID NOT NULL,
    is_active BOOLEAN DEFAULT true,
    last_triggered_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_alerts_active ON alert_rules(is_active);

-- Alert notifications
CREATE TABLE IF NOT EXISTS alert_notifications (
    notification_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    alert_id UUID NOT NULL,
    metric_value DOUBLE PRECISION,
    threshold_value DOUBLE PRECISION,
    message TEXT,
    status VARCHAR(20) NOT NULL CHECK (status IN ('sent', 'failed', 'pending')),
    sent_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    error_message TEXT,
    FOREIGN KEY (alert_id) REFERENCES alert_rules(alert_id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_notifications_alert ON alert_notifications(alert_id, sent_at DESC);

-- =====================================================
-- CRM INTEGRATIONS
-- =====================================================

-- CRM connections
CREATE TABLE IF NOT EXISTS crm_integrations (
    integration_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL,
    crm_type VARCHAR(50) NOT NULL CHECK (crm_type IN ('crm_ultra', 'salesforce', 'hubspot', 'pipedrive', 'monday', 'custom')),
    name VARCHAR(255) NOT NULL,
    config JSONB NOT NULL DEFAULT '{}',
    field_mappings JSONB DEFAULT '{}',
    sync_settings JSONB DEFAULT '{}',
    status VARCHAR(20) DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'error')),
    last_sync_at TIMESTAMP WITH TIME ZONE,
    last_sync_status VARCHAR(20),
    error_message TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_crm_org ON crm_integrations(organization_id);
CREATE INDEX IF NOT EXISTS idx_crm_type ON crm_integrations(crm_type);
CREATE INDEX IF NOT EXISTS idx_crm_status ON crm_integrations(status);

-- CRM sync logs
CREATE TABLE IF NOT EXISTS crm_sync_logs (
    log_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    integration_id UUID NOT NULL,
    sync_type VARCHAR(50) NOT NULL CHECK (sync_type IN ('full', 'incremental', 'manual', 'webhook')),
    direction VARCHAR(20) CHECK (direction IN ('inbound', 'outbound', 'bidirectional')),
    records_processed INTEGER DEFAULT 0,
    records_created INTEGER DEFAULT 0,
    records_updated INTEGER DEFAULT 0,
    records_failed INTEGER DEFAULT 0,
    status VARCHAR(20) NOT NULL CHECK (status IN ('running', 'success', 'failed', 'partial')),
    started_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    completed_at TIMESTAMP WITH TIME ZONE,
    error_details JSONB DEFAULT '[]',
    FOREIGN KEY (integration_id) REFERENCES crm_integrations(integration_id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_crm_logs_integration ON crm_sync_logs(integration_id, started_at DESC);

-- Lead data (from CRM)
CREATE TABLE IF NOT EXISTS leads (
    lead_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    crm_lead_id VARCHAR(255),
    crm_integration_id UUID,
    user_id UUID,
    source VARCHAR(100),
    status VARCHAR(50),
    quality_score DOUBLE PRECISION,
    value DOUBLE PRECISION,
    probability DOUBLE PRECISION,
    properties JSONB DEFAULT '{}',
    created_at_crm TIMESTAMP WITH TIME ZONE,
    updated_at_crm TIMESTAMP WITH TIME ZONE,
    first_seen_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    last_seen_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    FOREIGN KEY (crm_integration_id) REFERENCES crm_integrations(integration_id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_leads_integration ON leads(crm_integration_id);
CREATE INDEX IF NOT EXISTS idx_leads_status ON leads(status);
CREATE INDEX IF NOT EXISTS idx_leads_created ON leads(first_seen_at DESC);

-- Deal data (from CRM)
CREATE TABLE IF NOT EXISTS deals (
    deal_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    crm_deal_id VARCHAR(255),
    crm_integration_id UUID,
    lead_id UUID REFERENCES leads(lead_id) ON DELETE SET NULL,
    user_id UUID,
    deal_name VARCHAR(255),
    stage VARCHAR(50),
    value DOUBLE PRECISION,
    currency VARCHAR(3) DEFAULT 'USD',
    close_probability DOUBLE PRECISION,
    expected_close_date DATE,
    properties JSONB DEFAULT '{}',
    created_at_crm TIMESTAMP WITH TIME ZONE,
    updated_at_crm TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    FOREIGN KEY (crm_integration_id) REFERENCES crm_integrations(integration_id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_deals_integration ON deals(crm_integration_id);
CREATE INDEX IF NOT EXISTS idx_deals_lead ON deals(lead_id);
CREATE INDEX IF NOT EXISTS idx_deals_stage ON deals(stage);
CREATE INDEX IF NOT EXISTS idx_deals_expected_close ON deals(expected_close_date);

-- =====================================================
-- EXTERNAL ANALYTICS INTEGRATIONS
-- =====================================================

-- External analytics connections
CREATE TABLE IF NOT EXISTS external_analytics_connections (
    connection_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL,
    provider VARCHAR(50) NOT NULL CHECK (provider IN ('google_analytics', 'mixpanel', 'amplitude', 'segment', 'custom')),
    name VARCHAR(255) NOT NULL,
    config JSONB NOT NULL DEFAULT '{}',
    metric_mappings JSONB DEFAULT '{}',
    sync_settings JSONB DEFAULT '{}',
    status VARCHAR(20) DEFAULT 'active',
    last_sync_at TIMESTAMP WITH TIME ZONE,
    error_message TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_external_org ON external_analytics_connections(organization_id);
CREATE INDEX IF NOT EXISTS idx_external_provider ON external_analytics_connections(provider);

-- External analytics sync logs
CREATE TABLE IF NOT EXISTS external_sync_logs (
    log_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    connection_id UUID NOT NULL,
    sync_type VARCHAR(50),
    records_imported INTEGER DEFAULT 0,
    status VARCHAR(20) NOT NULL,
    started_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    completed_at TIMESTAMP WITH TIME ZONE,
    error_message TEXT,
    FOREIGN KEY (connection_id) REFERENCES external_analytics_connections(connection_id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_external_logs_connection ON external_sync_logs(connection_id, started_at DESC);

-- =====================================================
-- INVENTORY METRICS
-- =====================================================

-- Inventory snapshots
CREATE TABLE IF NOT EXISTS inventory_snapshots (
    snapshot_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    supplier_id UUID,
    part_id UUID,
    part_sku VARCHAR(100),
    part_name VARCHAR(255),
    stock_quantity INTEGER NOT NULL,
    available_quantity INTEGER NOT NULL,
    reserved_quantity INTEGER DEFAULT 0,
    on_order_quantity INTEGER DEFAULT 0,
    unit_cost DOUBLE PRECISION,
    value DOUBLE PRECISION,
    location VARCHAR(100),
    properties JSONB DEFAULT '{}',
    snapshot_date DATE NOT NULL,
    snapshot_time TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

SELECT create_hypertable('inventory_snapshots', 'snapshot_time', if_not_exists => TRUE);

CREATE INDEX IF NOT EXISTS idx_inventory_supplier ON inventory_snapshots(supplier_id);
CREATE INDEX IF NOT EXISTS idx_inventory_part ON inventory_snapshots(part_id);
CREATE INDEX IF NOT EXISTS idx_inventory_date ON inventory_snapshots(snapshot_date DESC);

-- Supplier performance metrics
CREATE TABLE IF NOT EXISTS supplier_performance (
    metric_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    supplier_id UUID NOT NULL,
    metric_date DATE NOT NULL,
    fulfillment_rate DOUBLE PRECISION,
    on_time_delivery_rate DOUBLE PRECISION,
    average_lead_time_days DOUBLE PRECISION,
    inventory_turnover_rate DOUBLE PRECISION,
    order_accuracy_rate DOUBLE PRECISION,
    return_rate DOUBLE PRECISION,
    total_orders INTEGER,
    total_revenue DOUBLE PRECISION,
    properties JSONB DEFAULT '{}'
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_supplier_perf_unique ON supplier_performance(supplier_id, metric_date);
CREATE INDEX IF NOT EXISTS idx_supplier_perf_date ON supplier_performance(metric_date DESC);

-- =====================================================
-- PERFORMANCE METRICS
-- =====================================================

-- API performance logs
CREATE TABLE IF NOT EXISTS api_performance_logs (
    log_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    endpoint VARCHAR(255) NOT NULL,
    method VARCHAR(10) NOT NULL,
    status_code INTEGER NOT NULL,
    duration_ms INTEGER NOT NULL,
    timestamp TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    user_id UUID,
    ip_address INET,
    user_agent TEXT,
    error_message TEXT
);

SELECT create_hypertable('api_performance_logs', 'timestamp', if_not_exists => TRUE);

CREATE INDEX IF NOT EXISTS idx_api_perf_endpoint ON api_performance_logs(endpoint, timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_api_perf_status ON api_performance_logs(status_code);
CREATE INDEX IF NOT EXISTS idx_api_perf_duration ON api_performance_logs(duration_ms);

-- Search performance metrics
CREATE TABLE IF NOT EXISTS search_performance_logs (
    log_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    search_query TEXT,
    results_count INTEGER,
    duration_ms INTEGER NOT NULL,
    match_score DOUBLE PRECISION,
    timestamp TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    user_id UUID,
    session_id UUID,
    filters JSONB DEFAULT '{}',
    sort_config JSONB DEFAULT '{}'
);

SELECT create_hypertable('search_performance_logs', 'timestamp', if_not_exists => TRUE);

CREATE INDEX IF NOT EXISTS idx_search_perf_timestamp ON search_performance_logs(timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_search_perf_user ON search_performance_logs(user_id);

-- =====================================================
-- AUDIT LOGS
-- =====================================================

-- Audit logs
CREATE TABLE IF NOT EXISTS audit_logs (
    log_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID,
    action VARCHAR(100) NOT NULL,
    entity_type VARCHAR(100),
    entity_id UUID,
    old_values JSONB,
    new_values JSONB,
    ip_address INET,
    user_agent TEXT,
    timestamp TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_user ON audit_logs(user_id, timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_audit_entity ON audit_logs(entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_audit_action ON audit_logs(action, timestamp DESC);

-- =====================================================
-- UTILITY VIEWS
-- =====================================================

-- Daily active users view
CREATE OR REPLACE VIEW daily_active_users AS
SELECT
    DATE_TRUNC('day', timestamp) AS date,
    COUNT(DISTINCT user_id) AS active_users
FROM analytics_events
WHERE user_id IS NOT NULL
GROUP BY DATE_TRUNC('day', timestamp)
ORDER BY date DESC;

-- Session metrics view
CREATE OR REPLACE VIEW session_metrics AS
SELECT
    DATE_TRUNC('day', start_time) AS date,
    COUNT(*) AS total_sessions,
    AVG(duration_seconds) AS avg_duration_seconds,
    AVG(page_views) AS avg_page_views,
    COUNT(DISTINCT user_id) AS unique_users
FROM user_sessions
WHERE end_time IS NOT NULL
GROUP BY DATE_TRUNC('day', start_time)
ORDER BY date DESC;

-- Lead funnel view
CREATE OR REPLACE VIEW lead_funnel_summary AS
SELECT
    DATE_TRUNC('week', first_seen_at) AS week,
    COUNT(*) AS total_leads,
    SUM(CASE WHEN status = 'new' THEN 1 ELSE 0 END) AS new_leads,
    SUM(CASE WHEN status = 'contacted' THEN 1 ELSE 0 END) AS contacted_leads,
    SUM(CASE WHEN status = 'qualified' THEN 1 ELSE 0 END) AS qualified_leads,
    SUM(CASE WHEN status = 'converted' THEN 1 ELSE 0 END) AS converted_leads,
    AVG(quality_score) AS avg_quality_score
FROM leads
GROUP BY DATE_TRUNC('week', first_seen_at)
ORDER BY week DESC;

-- =====================================================
-- FUNCTIONS & TRIGGERS
-- =====================================================

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Apply updated_at trigger to relevant tables
CREATE TRIGGER update_dashboards_updated_at BEFORE UPDATE ON dashboards
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_dashboard_widgets_updated_at BEFORE UPDATE ON dashboard_widgets
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_funnels_updated_at BEFORE UPDATE ON funnels
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_reports_updated_at BEFORE UPDATE ON reports
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_alert_rules_updated_at BEFORE UPDATE ON alert_rules
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_crm_integrations_updated_at BEFORE UPDATE ON crm_integrations
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_deals_updated_at BEFORE UPDATE ON deals
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_external_analytics_connections_updated_at BEFORE UPDATE ON external_analytics_connections
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- =====================================================
-- INITIAL DATA
-- =====================================================

-- Insert default dashboard templates
INSERT INTO dashboards (dashboard_id, name, description, template_type, owner_id, is_public, is_template, layout, settings) VALUES
(
    '00000000-0000-0000-0000-000000000001',
    'Executive Overview',
    'High-level business metrics and KPIs for executives',
    'executive',
    '00000000-0000-0000-0000-000000000000',
    true,
    true,
    '[]'::JSONB,
    '{"refresh_interval_seconds": 300}'::JSONB
),
(
    '00000000-0000-0000-0000-000000000002',
    'Dealer Dashboard',
    'Personal sales and lead tracking dashboard',
    'dealer',
    '00000000-0000-0000-0000-000000000000',
    true,
    true,
    '[]'::JSONB,
    '{"refresh_interval_seconds": 60}'::JSONB
),
(
    '00000000-0000-0000-0000-000000000003',
    'Supplier Dashboard',
    'Inventory and performance metrics for suppliers',
    'supplier',
    '00000000-0000-0000-0000-000000000000',
    true,
    true,
    '[]'::JSONB,
    '{"refresh_interval_seconds": 300}'::JSONB
),
(
    '00000000-0000-0000-0000-000000000004',
    'Admin Dashboard',
    'System-wide metrics and operational analytics',
    'admin',
    '00000000-0000-0000-0000-000000000000',
    true,
    true,
    '[]'::JSONB,
    '{"refresh_interval_seconds": 300}'::JSONB
) ON CONFLICT DO NOTHING;
