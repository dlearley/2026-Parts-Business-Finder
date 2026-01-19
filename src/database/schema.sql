-- CRM Sales Pipeline Database Schema
-- PostgreSQL 14+

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Users table
CREATE TABLE IF NOT EXISTS users (
    user_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    email VARCHAR(255) UNIQUE NOT NULL,
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100) NOT NULL,
    role VARCHAR(50) NOT NULL DEFAULT 'sales_rep',
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Leads table
CREATE TABLE IF NOT EXISTS leads (
    lead_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    email VARCHAR(255),
    company_name VARCHAR(255),
    first_name VARCHAR(100),
    last_name VARCHAR(100),
    phone VARCHAR(50),
    lead_score INTEGER DEFAULT 0,
    lead_status VARCHAR(50) DEFAULT 'new',
    source VARCHAR(100),
    industry VARCHAR(100),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Accounts table
CREATE TABLE IF NOT EXISTS accounts (
    account_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    account_name VARCHAR(255) NOT NULL,
    industry VARCHAR(100),
    website VARCHAR(255),
    phone VARCHAR(50),
    address TEXT,
    annual_revenue DECIMAL(15,2),
    employee_count INTEGER,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Contacts table
CREATE TABLE IF NOT EXISTS contacts (
    contact_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    account_id UUID REFERENCES accounts(account_id) ON DELETE CASCADE,
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100) NOT NULL,
    email VARCHAR(255),
    phone VARCHAR(50),
    title VARCHAR(100),
    is_primary BOOLEAN DEFAULT false,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Deal stages configuration
CREATE TABLE IF NOT EXISTS deal_stages (
    stage_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    stage_name VARCHAR(100) NOT NULL,
    stage_order INTEGER NOT NULL UNIQUE,
    probability_default INTEGER NOT NULL CHECK (probability_default BETWEEN 0 AND 100),
    description TEXT,
    color VARCHAR(7) DEFAULT '#3B82F6',
    entry_criteria TEXT,
    exit_criteria TEXT,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Main deals table
CREATE TABLE IF NOT EXISTS deals (
    deal_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    lead_id UUID REFERENCES leads(lead_id) ON DELETE SET NULL,
    account_id UUID REFERENCES accounts(account_id) ON DELETE SET NULL,
    primary_contact_id UUID REFERENCES contacts(contact_id) ON DELETE SET NULL,
    primary_owner_id UUID REFERENCES users(user_id) ON DELETE SET NULL,
    secondary_owner_id UUID REFERENCES users(user_id) ON DELETE SET NULL,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    amount_quoted DECIMAL(15,2),
    amount_estimated DECIMAL(15,2),
    amount_actual DECIMAL(15,2),
    probability INTEGER NOT NULL CHECK (probability BETWEEN 0 AND 100) DEFAULT 10,
    current_stage UUID REFERENCES deal_stages(stage_id) NOT NULL,
    expected_close_date DATE,
    actual_close_date DATE,
    deal_type VARCHAR(50),
    status VARCHAR(20) DEFAULT 'open',
    health_score INTEGER DEFAULT 50 CHECK (health_score BETWEEN 0 AND 100),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_by UUID REFERENCES users(user_id),
    updated_by UUID REFERENCES users(user_id),
    days_in_stage INTEGER DEFAULT 0,
    days_in_pipeline INTEGER DEFAULT 0
);

-- Deal activities table
CREATE TABLE IF NOT EXISTS deal_activities (
    activity_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    deal_id UUID REFERENCES deals(deal_id) ON DELETE CASCADE NOT NULL,
    activity_type VARCHAR(50) NOT NULL,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    notes TEXT,
    user_id UUID REFERENCES users(user_id) ON DELETE SET NULL,
    activity_date TIMESTAMP NOT NULL,
    duration_minutes INTEGER,
    is_completed BOOLEAN DEFAULT false,
    due_date TIMESTAMP,
    attachments JSONB,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_by UUID REFERENCES users(user_id)
);

-- Deal milestones table
CREATE TABLE IF NOT EXISTS deal_milestones (
    milestone_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    deal_id UUID REFERENCES deals(deal_id) ON DELETE CASCADE NOT NULL,
    milestone_name VARCHAR(255) NOT NULL,
    description TEXT,
    target_date DATE,
    actual_date DATE,
    status VARCHAR(20) DEFAULT 'pending',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Deal history/audit trail
CREATE TABLE IF NOT EXISTS deal_history (
    history_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    deal_id UUID REFERENCES deals(deal_id) ON DELETE CASCADE NOT NULL,
    field_changed VARCHAR(100) NOT NULL,
    old_value TEXT,
    new_value TEXT,
    changed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    changed_by UUID REFERENCES users(user_id)
);

-- Custom fields definition
CREATE TABLE IF NOT EXISTS deal_custom_fields (
    custom_field_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    field_name VARCHAR(100) NOT NULL,
    field_type VARCHAR(20) NOT NULL,
    field_config JSONB,
    is_required BOOLEAN DEFAULT false,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_by UUID REFERENCES users(user_id)
);

-- Custom field values
CREATE TABLE IF NOT EXISTS deal_custom_field_values (
    field_value_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    deal_id UUID REFERENCES deals(deal_id) ON DELETE CASCADE NOT NULL,
    custom_field_id UUID REFERENCES deal_custom_fields(custom_field_id) ON DELETE CASCADE NOT NULL,
    value TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(deal_id, custom_field_id)
);

-- Deal forecasts table
CREATE TABLE IF NOT EXISTS deal_forecasts (
    forecast_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES users(user_id) ON DELETE CASCADE,
    team_id UUID,
    forecast_period VARCHAR(20) NOT NULL,
    forecast_value DECIMAL(15,2) NOT NULL,
    actual_value DECIMAL(15,2),
    period_start DATE NOT NULL,
    period_end DATE NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Products/SKUs linked to deals
CREATE TABLE IF NOT EXISTS deal_products (
    deal_product_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    deal_id UUID REFERENCES deals(deal_id) ON DELETE CASCADE NOT NULL,
    product_id UUID,
    sku VARCHAR(100),
    product_name VARCHAR(255) NOT NULL,
    quantity INTEGER DEFAULT 1,
    unit_price DECIMAL(15,2) NOT NULL,
    total_price DECIMAL(15,2) NOT NULL,
    margin_percent DECIMAL(5,2),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Indexes for performance
CREATE INDEX idx_deals_current_stage ON deals(current_stage);
CREATE INDEX idx_deals_primary_owner ON deals(primary_owner_id);
CREATE INDEX idx_deals_status ON deals(status);
CREATE INDEX idx_deals_expected_close_date ON deals(expected_close_date);
CREATE INDEX idx_deals_amount_quoted ON deals(amount_quoted);
CREATE INDEX idx_deals_created_at ON deals(created_at);

CREATE INDEX idx_deal_activities_deal_id ON deal_activities(deal_id);
CREATE INDEX idx_deal_activities_activity_type ON deal_activities(activity_type);
CREATE INDEX idx_deal_activities_created_at ON deal_activities(created_at);

CREATE INDEX idx_deal_history_deal_id ON deal_history(deal_id);
CREATE INDEX idx_deal_history_changed_at ON deal_history(changed_at);

CREATE INDEX idx_deal_milestones_deal_id ON deal_milestones(deal_id);

CREATE INDEX idx_deal_custom_field_values_deal_id ON deal_custom_field_values(deal_id);
CREATE INDEX idx_deal_custom_field_values_field_id ON deal_custom_field_values(custom_field_id);

-- Full-text search indexes
CREATE INDEX idx_deals_title_search ON deals USING gin(to_tsvector('english', title));
CREATE INDEX idx_deals_description_search ON deals USING gin(to_tsvector('english', description));
CREATE INDEX idx_deal_activities_title_search ON deal_activities USING gin(to_tsvector('english', title));

-- Insert default deal stages
INSERT INTO deal_stages (stage_name, stage_order, probability_default, description, color) VALUES
('Prospecting', 1, 10, 'Initial contact and qualification', '#6B7280'),
('Qualification', 2, 25, 'Understanding needs and fit', '#3B82F6'),
('Proposal', 3, 50, 'Sending quote or proposal', '#8B5CF6'),
('Negotiation', 4, 75, 'Terms and pricing discussions', '#F59E0B'),
('Closed Won', 5, 100, 'Deal successfully closed', '#10B981'),
('Closed Lost', 6, 0, 'Deal lost', '#EF4444')
ON CONFLICT (stage_order) DO NOTHING;