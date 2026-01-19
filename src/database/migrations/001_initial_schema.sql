-- Health Check Results
CREATE TABLE IF NOT EXISTS health_checks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  service_name VARCHAR(100) NOT NULL,
  check_type VARCHAR(50) NOT NULL, -- 'liveness', 'readiness', 'detailed'
  status VARCHAR(50) NOT NULL, -- 'healthy', 'degraded', 'unhealthy'
  latency_ms INTEGER,
  details JSONB,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_health_checks_service_name ON health_checks(service_name);
CREATE INDEX IF NOT EXISTS idx_health_checks_created_at ON health_checks(created_at);
CREATE INDEX IF NOT EXISTS idx_health_checks_status ON health_checks(status);

-- Performance Metrics Snapshots
CREATE TABLE IF NOT EXISTS performance_metrics (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  timestamp TIMESTAMP NOT NULL,
  metric_name VARCHAR(255) NOT NULL,
  metric_value NUMERIC NOT NULL,
  dimension_key VARCHAR(255),
  dimension_value VARCHAR(255),
  percentile VARCHAR(10), -- 'p50', 'p95', 'p99', etc.
  labels JSONB,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_performance_metrics_timestamp ON performance_metrics(timestamp);
CREATE INDEX IF NOT EXISTS idx_performance_metrics_name ON performance_metrics(metric_name);
CREATE INDEX IF NOT EXISTS idx_performance_metrics_dimension ON performance_metrics(dimension_key, dimension_value);

-- Incident Tracking
CREATE TABLE IF NOT EXISTS incidents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  incident_id VARCHAR(50) UNIQUE NOT NULL,
  alert_name VARCHAR(255) NOT NULL,
  severity VARCHAR(50) NOT NULL, -- 'critical', 'high', 'medium', 'low'
  status VARCHAR(50) NOT NULL, -- 'active', 'acknowledged', 'resolved', 'silenced'
  detected_at TIMESTAMP NOT NULL,
  resolved_at TIMESTAMP,
  duration_seconds INTEGER,
  impact_summary TEXT,
  root_cause TEXT,
  remediation TEXT,
  assigned_to VARCHAR(255),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_incidents_incident_id ON incidents(incident_id);
CREATE INDEX IF NOT EXISTS idx_incidents_status ON incidents(status);
CREATE INDEX IF NOT EXISTS idx_incidents_severity ON incidents(severity);
CREATE INDEX IF NOT EXISTS idx_incidents_detected_at ON incidents(detected_at);

-- SLO Tracking
CREATE TABLE IF NOT EXISTS slo_tracking (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  service_name VARCHAR(100) NOT NULL,
  slo_name VARCHAR(255) NOT NULL,
  measurement_type VARCHAR(50) NOT NULL, -- 'availability', 'latency', 'error_rate'
  target_percentage NUMERIC NOT NULL,
  achieved_percentage NUMERIC NOT NULL,
  error_budget_consumed NUMERIC NOT NULL DEFAULT 0,
  error_budget_total NUMERIC NOT NULL DEFAULT 0,
  window_start TIMESTAMP NOT NULL,
  window_end TIMESTAMP NOT NULL,
  total_requests INTEGER NOT NULL DEFAULT 0,
  successful_requests INTEGER NOT NULL DEFAULT 0,
  failed_requests INTEGER NOT NULL DEFAULT 0,
  within_slo BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_slo_tracking_service_name ON slo_tracking(service_name);
CREATE INDEX IF NOT EXISTS idx_slo_tracking_window ON slo_tracking(window_start, window_end);
CREATE INDEX IF NOT EXISTS idx_slo_tracking_within_slo ON slo_tracking(within_slo);

-- Alert Notifications
CREATE TABLE IF NOT EXISTS alert_notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  alert_name VARCHAR(255) NOT NULL,
  severity VARCHAR(50) NOT NULL,
  message TEXT NOT NULL,
  channel VARCHAR(50) NOT NULL, -- 'slack', 'pagerduty', 'email', 'webhook'
  notification_status VARCHAR(50) NOT NULL, -- 'sent', 'failed', 'pending'
  response TEXT,
  error_message TEXT,
  sent_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_alert_notifications_alert_name ON alert_notifications(alert_name);
CREATE INDEX IF NOT EXISTS idx_alert_notifications_sent_at ON alert_notifications(sent_at);
CREATE INDEX IF NOT EXISTS idx_alert_notifications_severity ON alert_notifications(severity);

-- Error Log Aggregation
CREATE TABLE IF NOT EXISTS error_aggregations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  error_code VARCHAR(50) NOT NULL,
  error_message TEXT NOT NULL,
  service_name VARCHAR(100) NOT NULL,
  occurrence_count INTEGER NOT NULL DEFAULT 1,
  last_occurrence TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  first_occurrence TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  context JSONB,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_error_aggregations_error_code ON error_aggregations(error_code);
CREATE INDEX IF NOT EXISTS idx_error_aggregations_service_name ON error_aggregations(service_name);
CREATE INDEX IF NOT EXISTS idx_error_aggregations_last_occurrence ON error_aggregations(last_occurrence);
CREATE INDEX IF NOT EXISTS idx_error_aggregations_occurrence_count ON error_aggregations(occurrence_count DESC);

-- Business Metrics
CREATE TABLE IF NOT EXISTS business_metrics (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  timestamp TIMESTAMP NOT NULL,
  metric_name VARCHAR(255) NOT NULL, -- 'leads_created', 'deals_created', 'revenue'
  metric_value NUMERIC NOT NULL,
  organization_id VARCHAR(100),
  dimension_key VARCHAR(255),
  dimension_value VARCHAR(255),
  metadata JSONB,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_business_metrics_timestamp ON business_metrics(timestamp);
CREATE INDEX IF NOT EXISTS idx_business_metrics_name ON business_metrics(metric_name);
CREATE INDEX IF NOT EXISTS idx_business_metrics_organization ON business_metrics(organization_id);

-- Circuit Breaker States
CREATE TABLE IF NOT EXISTS circuit_breaker_states (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  service_name VARCHAR(100) NOT NULL,
  operation_name VARCHAR(255) NOT NULL,
  state VARCHAR(20) NOT NULL, -- 'closed', 'open', 'half-open'
  failures INTEGER NOT NULL DEFAULT 0,
  successes INTEGER NOT NULL DEFAULT 0,
  last_failure_time TIMESTAMP,
  last_success_time TIMESTAMP,
  failure_rate NUMERIC DEFAULT 0,
  total_requests INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create unique constraint
ALTER TABLE circuit_breaker_states ADD CONSTRAINT unique_service_operation 
  UNIQUE (service_name, operation_name);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_circuit_breaker_states_service ON circuit_breaker_states(service_name);
CREATE INDEX IF NOT EXISTS idx_circuit_breaker_states_state ON circuit_breaker_states(state);

-- Retry Attempts
CREATE TABLE IF NOT EXISTS retry_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  service_name VARCHAR(100) NOT NULL,
  operation_name VARCHAR(255) NOT NULL,
  attempt_number INTEGER NOT NULL,
  success BOOLEAN NOT NULL,
  error_message TEXT,
  duration_ms INTEGER,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_retry_attempts_service ON retry_attempts(service_name);
CREATE INDEX IF NOT EXISTS idx_retry_attempts_created_at ON retry_attempts(created_at);
CREATE INDEX IF NOT EXISTS idx_retry_attempts_success ON retry_attempts(success);

-- User Organizations (for multi-tenancy)
CREATE TABLE IF NOT EXISTS organizations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(255) NOT NULL,
  domain VARCHAR(255) UNIQUE,
  subscription_tier VARCHAR(50) NOT NULL DEFAULT 'basic', -- 'basic', 'premium', 'enterprise'
  settings JSONB DEFAULT '{}',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Users
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email VARCHAR(255) UNIQUE NOT NULL,
  first_name VARCHAR(100) NOT NULL,
  last_name VARCHAR(100) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role VARCHAR(50) NOT NULL DEFAULT 'user', -- 'admin', 'user', 'viewer'
  organization_id UUID REFERENCES organizations(id),
  is_active BOOLEAN NOT NULL DEFAULT true,
  last_login TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create indexes for organizations and users
CREATE INDEX IF NOT EXISTS idx_users_organization_id ON users(organization_id);
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);

-- Leads
CREATE TABLE IF NOT EXISTS leads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  first_name VARCHAR(100) NOT NULL,
  last_name VARCHAR(100) NOT NULL,
  email VARCHAR(255),
  phone VARCHAR(50),
  company VARCHAR(255),
  title VARCHAR(255),
  source VARCHAR(100) NOT NULL, -- 'website', 'referral', 'cold_call', etc.
  status VARCHAR(50) NOT NULL DEFAULT 'new', -- 'new', 'contacted', 'qualified', 'unqualified'
  organization_id UUID REFERENCES organizations(id),
  assigned_to UUID REFERENCES users(id),
  custom_fields JSONB DEFAULT '{}',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create indexes for leads
CREATE INDEX IF NOT EXISTS idx_leads_organization_id ON leads(organization_id);
CREATE INDEX IF NOT EXISTS idx_leads_assigned_to ON leads(assigned_to);
CREATE INDEX IF NOT EXISTS idx_leads_status ON leads(status);
CREATE INDEX IF NOT EXISTS idx_leads_source ON leads(source);
CREATE INDEX IF NOT EXISTS idx_leads_email ON leads(email);

-- Deals/Opportunities
CREATE TABLE IF NOT EXISTS deals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title VARCHAR(255) NOT NULL,
  description TEXT,
  value NUMERIC(15,2),
  currency VARCHAR(3) DEFAULT 'USD',
  stage VARCHAR(50) NOT NULL, -- 'prospecting', 'qualification', 'proposal', 'negotiation', 'closed_won', 'closed_lost'
  probability INTEGER DEFAULT 0, -- 0-100
  expected_close_date DATE,
  actual_close_date DATE,
  lead_id UUID REFERENCES leads(id),
  organization_id UUID REFERENCES organizations(id),
  assigned_to UUID REFERENCES users(id),
  custom_fields JSONB DEFAULT '{}',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create indexes for deals
CREATE INDEX IF NOT EXISTS idx_deals_organization_id ON deals(organization_id);
CREATE INDEX IF NOT EXISTS idx_deals_assigned_to ON deals(assigned_to);
CREATE INDEX IF NOT EXISTS idx_deals_stage ON deals(stage);
CREATE INDEX IF NOT EXISTS idx_deals_lead_id ON deals(lead_id);
CREATE INDEX IF NOT EXISTS idx_deals_expected_close_date ON deals(expected_close_date);

-- Activities/Tasks
CREATE TABLE IF NOT EXISTS activities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  type VARCHAR(50) NOT NULL, -- 'call', 'email', 'meeting', 'task', 'note'
  title VARCHAR(255) NOT NULL,
  description TEXT,
  status VARCHAR(50) NOT NULL DEFAULT 'pending', -- 'pending', 'completed', 'cancelled'
  priority VARCHAR(20) DEFAULT 'medium', -- 'low', 'medium', 'high', 'urgent'
  due_date TIMESTAMP,
  completed_at TIMESTAMP,
  lead_id UUID REFERENCES leads(id),
  deal_id UUID REFERENCES deals(id),
  organization_id UUID REFERENCES organizations(id),
  assigned_to UUID REFERENCES users(id),
  created_by UUID REFERENCES users(id),
  custom_fields JSONB DEFAULT '{}',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create indexes for activities
CREATE INDEX IF NOT EXISTS idx_activities_organization_id ON activities(organization_id);
CREATE INDEX IF NOT EXISTS idx_activities_assigned_to ON activities(assigned_to);
CREATE INDEX IF NOT EXISTS idx_activities_lead_id ON activities(lead_id);
CREATE INDEX IF NOT EXISTS idx_activities_deal_id ON activities(deal_id);
CREATE INDEX IF NOT EXISTS idx_activities_type ON activities(type);
CREATE INDEX IF NOT EXISTS idx_activities_status ON activities(status);
CREATE INDEX IF NOT EXISTS idx_activities_due_date ON activities(due_date);

-- Comments/Notes
CREATE TABLE IF NOT EXISTS comments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  content TEXT NOT NULL,
  entity_type VARCHAR(50) NOT NULL, -- 'lead', 'deal', 'activity'
  entity_id UUID NOT NULL,
  organization_id UUID REFERENCES organizations(id),
  created_by UUID REFERENCES users(id),
  is_internal BOOLEAN DEFAULT false,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create indexes for comments
CREATE INDEX IF NOT EXISTS idx_comments_organization_id ON comments(organization_id);
CREATE INDEX IF NOT EXISTS idx_comments_entity ON comments(entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_comments_created_by ON comments(created_by);

-- File Attachments
CREATE TABLE IF NOT EXISTS attachments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  filename VARCHAR(255) NOT NULL,
  original_filename VARCHAR(255) NOT NULL,
  mime_type VARCHAR(100) NOT NULL,
  file_size BIGINT NOT NULL,
  storage_path VARCHAR(500) NOT NULL,
  entity_type VARCHAR(50) NOT NULL, -- 'lead', 'deal', 'activity', 'comment'
  entity_id UUID NOT NULL,
  organization_id UUID REFERENCES organizations(id),
  uploaded_by UUID REFERENCES users(id),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create indexes for attachments
CREATE INDEX IF NOT EXISTS idx_attachments_organization_id ON attachments(organization_id);
CREATE INDEX IF NOT EXISTS idx_attachments_entity ON attachments(entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_attachments_uploaded_by ON attachments(uploaded_by);

-- Insert sample data
INSERT INTO organizations (id, name, domain, subscription_tier, settings) VALUES
  ('550e8400-e29b-41d4-a716-446655440001', 'Acme Corporation', 'acme.com', 'enterprise', '{"features": ["advanced_reporting", "api_access", "custom_fields"]}'),
  ('550e8400-e29b-41d4-a716-446655440002', 'TechStart Inc', 'techstart.io', 'premium', '{"features": ["api_access", "custom_fields"]}'),
  ('550e8400-e29b-41d4-a716-446655440003', 'Local Business', NULL, 'basic', '{"features": []}');

INSERT INTO users (id, email, first_name, last_name, password_hash, role, organization_id, is_active) VALUES
  ('650e8400-e29b-41d4-a716-446655440001', 'admin@acme.com', 'Admin', 'User', '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewdBPj8L8G1.0mZa', 'admin', '550e8400-e29b-41d4-a716-446655440001', true),
  ('650e8400-e29b-41d4-a716-446655440002', 'john@acme.com', 'John', 'Smith', '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewdBPj8L8G1.0mZa', 'user', '550e8400-e29b-41d4-a716-446655440001', true),
  ('650e8400-e29b-41d4-a716-446655440003', 'jane@techstart.io', 'Jane', 'Doe', '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewdBPj8L8G1.0mZa', 'user', '550e8400-e29b-41d4-a716-446655440002', true);

-- Insert sample leads
INSERT INTO leads (id, first_name, last_name, email, phone, company, title, source, status, organization_id, assigned_to, created_at) VALUES
  ('750e8400-e29b-41d4-a716-446655440001', 'Alice', 'Johnson', 'alice@startup.com', '+1234567890', 'StartupCorp', 'CEO', 'website', 'qualified', '550e8400-e29b-41d4-a716-446655440001', '650e8400-e29b-41d4-a716-446655440002', NOW() - INTERVAL '2 days'),
  ('750e8400-e29b-41d4-a716-446655440002', 'Bob', 'Wilson', 'bob@enterprise.com', '+1234567891', 'Enterprise LLC', 'CTO', 'referral', 'new', '550e8400-e29b-41d4-a716-446655440001', '650e8400-e29b-41d4-a716-446655440002', NOW() - INTERVAL '1 day'),
  ('750e8400-e29b-41d4-a716-446655440003', 'Carol', 'Davis', 'carol@company.com', '+1234567892', 'Company Inc', 'VP Sales', 'cold_call', 'contacted', '550e8400-e29b-41d4-a716-446655440002', '650e8400-e29b-41d4-a716-446655440003', NOW() - INTERVAL '3 hours');

-- Insert sample deals
INSERT INTO deals (id, title, description, value, currency, stage, probability, expected_close_date, lead_id, organization_id, assigned_to, created_at) VALUES
  ('850e8400-e29b-41d4-a716-446655440001', 'Enterprise Software License', 'Large enterprise software deployment', 50000.00, 'USD', 'proposal', 75, CURRENT_DATE + INTERVAL '30 days', '750e8400-e29b-41d4-a716-446655440001', '550e8400-e29b-41d4-a716-446655440001', '650e8400-e29b-41d4-a716-446655440002', NOW() - INTERVAL '5 days'),
  ('850e8400-e29b-41d4-a716-446655440002', 'Consulting Services', 'Strategic consulting engagement', 25000.00, 'USD', 'qualification', 50, CURRENT_DATE + INTERVAL '60 days', '750e8400-e29b-41d4-a716-446655440002', '550e8400-e29b-41d4-a716-446655440001', '650e8400-e29b-41d4-a716-446655440002', NOW() - INTERVAL '2 days'),
  ('850e8400-e29b-41d4-a716-446655440003', 'Monthly Subscription', 'Recurring SaaS subscription', 1200.00, 'USD', 'negotiation', 90, CURRENT_DATE + INTERVAL '15 days', '750e8400-e29b-41d4-a716-446655440003', '550e8400-e29b-41d4-a716-446655440002', '650e8400-e29b-41d4-a716-446655440003', NOW() - INTERVAL '1 day');

-- Insert sample activities
INSERT INTO activities (id, type, title, description, status, priority, due_date, lead_id, deal_id, organization_id, assigned_to, created_by, created_at) VALUES
  ('950e8400-e29b-41d4-a716-446655440001', 'call', 'Follow up call with Alice', 'Discuss implementation timeline and technical requirements', 'completed', 'high', NOW() - INTERVAL '1 day', '750e8400-e29b-41d4-a716-446655440001', '850e8400-e29b-41d4-a716-446655440001', '550e8400-e29b-41d4-a716-446655440001', '650e8400-e29b-41d4-a716-446655440002', '650e8400-e29b-41d4-a716-446655440002', NOW() - INTERVAL '2 days'),
  ('950e8400-e29b-41d4-a716-446655440002', 'email', 'Send proposal to Bob', 'Prepare and send detailed proposal for consulting services', 'pending', 'medium', NOW() + INTERVAL '1 day', '750e8400-e29b-41d4-a716-446655440002', '850e8400-e29b-41d4-a716-446655440002', '550e8400-e29b-41d4-a716-446655440001', '650e8400-e29b-41d4-a716-446655440002', '650e8400-e29b-41d4-a716-446655440002', NOW() - INTERVAL '1 day'),
  ('950e8400-e29b-41d4-a716-446655440003', 'meeting', 'Contract negotiation with Carol', 'Finalize contract terms and pricing', 'pending', 'urgent', NOW() + INTERVAL '3 hours', '750e8400-e29b-41d4-a716-446655440003', '850e8400-e29b-41d4-a716-446655440003', '550e8400-e29b-41d4-a716-446655440002', '650e8400-e29b-41d4-a716-446655440003', '650e8400-e29b-41d4-a716-446655440003', NOW() - INTERVAL '2 hours');

-- Insert sample comments
INSERT INTO comments (id, content, entity_type, entity_id, organization_id, created_by, created_at) VALUES
  ('a50e8400-e29b-41d4-a716-446655440001', 'Very interested in our enterprise solution. Budget confirmed.', 'lead', '750e8400-e29b-41d4-a716-446655440001', '550e8400-e29b-41d4-a716-446655440001', '650e8400-e29b-41d4-a716-446655440002', NOW() - INTERVAL '1 day'),
  ('a50e8400-e29b-41d4-a716-446655440002', 'Deal is progressing well. Decision maker is engaged.', 'deal', '850e8400-e29b-41d4-a716-446655440001', '550e8400-e29b-41d4-a716-446655440001', '650e8400-e29b-41d4-a716-446655440002', NOW() - INTERVAL '3 hours'),
  ('a50e8400-e29b-41d4-a716-446655440003', 'Customer is ready to sign. Just need final approval.', 'deal', '850e8400-e29b-41d4-a716-446655440003', '550e8400-e29b-41d4-a716-446655440002', '650e8400-e29b-41d4-a716-446655440003', NOW() - INTERVAL '1 hour');