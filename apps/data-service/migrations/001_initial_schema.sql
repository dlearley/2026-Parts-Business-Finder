-- Data Governance Schema Migration
-- Version: 1.0.0

-- Enable UUID extension if not already enabled
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Data Assets Table
-- Stores metadata about all data assets in the system
CREATE TABLE IF NOT EXISTS data_assets (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL,
    description TEXT,
    category VARCHAR(50) NOT NULL CHECK (category IN (
        'customer', 'financial', 'operational', 'technical', 'personal'
    )),
    owner_id VARCHAR(255) NOT NULL,
    classification_level VARCHAR(50) NOT NULL CHECK (classification_level IN (
        'public', 'internal', 'confidential', 'restricted'
    )),
    sensitivity_score INTEGER NOT NULL DEFAULT 0 CHECK (sensitivity_score BETWEEN 0 AND 100),
    retention_days INTEGER NOT NULL CHECK (retention_days > 0),
    encryption_required BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- Data Classifications Table
-- Stores classification history for each asset
CREATE TABLE IF NOT EXISTS data_classifications (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    asset_id UUID NOT NULL REFERENCES data_assets(id) ON DELETE CASCADE,
    classification_level VARCHAR(50) NOT NULL CHECK (classification_level IN (
        'public', 'internal', 'confidential', 'restricted'
    )),
    sensitivity_level VARCHAR(50) NOT NULL CHECK (sensitivity_level IN (
        'low', 'medium', 'high', 'critical'
    )),
    category VARCHAR(50) NOT NULL CHECK (category IN (
        'customer', 'financial', 'operational', 'technical', 'personal'
    )),
    regulatory_requirements TEXT[] NOT NULL DEFAULT '{}',
    classified_by VARCHAR(255) NOT NULL,
    classified_date TIMESTAMP NOT NULL DEFAULT NOW(),
    review_date TIMESTAMP NOT NULL,
    justification TEXT,
    confidence_score DECIMAL(5,4) NOT NULL CHECK (confidence_score BETWEEN 0 AND 1),
    manual_review_required BOOLEAN NOT NULL DEFAULT false
);

-- Data Lineage Table
-- Tracks data flow and transformations
CREATE TABLE IF NOT EXISTS data_lineage (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    source_asset_id UUID NOT NULL REFERENCES data_assets(id) ON DELETE CASCADE,
    destination_asset_id UUID NOT NULL REFERENCES data_assets(id) ON DELETE CASCADE,
    transformation_type VARCHAR(50) NOT NULL CHECK (transformation_type IN (
        'copy', 'transform', 'aggregate', 'filter', 'join'
    )),
    purpose TEXT,
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- Access Policies Table
-- Stores access control policies based on classification
CREATE TABLE IF NOT EXISTS access_policies (
    id VARCHAR(255) PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    classification_level VARCHAR(50) NOT NULL CHECK (classification_level IN (
        'public', 'internal', 'confidential', 'restricted'
    )),
    allowed_roles TEXT[] NOT NULL,
    conditions JSONB NOT NULL DEFAULT '[]',
    field_level_access JSONB,
    active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- Retention Policies Table
-- Stores data retention policies
CREATE TABLE IF NOT EXISTS retention_policies (
    id VARCHAR(255) PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    classification_level VARCHAR(50) NOT NULL CHECK (classification_level IN (
        'public', 'internal', 'confidential', 'restricted'
    )),
    data_category VARCHAR(50) CHECK (data_category IN (
        'customer', 'financial', 'operational', 'technical', 'personal'
    )),
    retention_days INTEGER NOT NULL CHECK (retention_days > 0),
    deletion_method VARCHAR(50) NOT NULL CHECK (deletion_method IN ('soft', 'hard')),
    legal_hold_exempt BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- Audit Logs Table
-- Stores audit trail for all governance actions
CREATE TABLE IF NOT EXISTS audit_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    entity_type VARCHAR(50) NOT NULL CHECK (entity_type IN (
        'asset', 'classification', 'policy', 'access'
    )),
    entity_id VARCHAR(255) NOT NULL,
    action VARCHAR(255) NOT NULL,
    user_id VARCHAR(255) NOT NULL,
    changes JSONB NOT NULL DEFAULT '{}',
    timestamp TIMESTAMP NOT NULL DEFAULT NOW(),
    ip_address VARCHAR(45)
);

-- Legal Holds Table
-- Stores legal hold information to prevent data deletion
CREATE TABLE IF NOT EXISTS legal_holds (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    asset_ids TEXT[] NOT NULL,
    case_reference VARCHAR(255) NOT NULL,
    reason TEXT,
    hold_date TIMESTAMP NOT NULL DEFAULT NOW(),
    release_date TIMESTAMP,
    created_by VARCHAR(255) NOT NULL,
    active BOOLEAN NOT NULL DEFAULT true
);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_data_assets_classification ON data_assets(classification_level);
CREATE INDEX IF NOT EXISTS idx_data_assets_category ON data_assets(category);
CREATE INDEX IF NOT EXISTS idx_data_assets_owner ON data_assets(owner_id);
CREATE INDEX IF NOT EXISTS idx_data_assets_created ON data_assets(created_at);

CREATE INDEX IF NOT EXISTS idx_data_classifications_asset ON data_classifications(asset_id);
CREATE INDEX IF NOT EXISTS idx_data_classifications_date ON data_classifications(classified_date);
CREATE INDEX IF NOT EXISTS idx_data_classifications_review ON data_classifications(review_date);
CREATE INDEX IF NOT EXISTS idx_data_classifications_manual_review ON data_classifications(manual_review_required);

CREATE INDEX IF NOT EXISTS idx_data_lineage_source ON data_lineage(source_asset_id);
CREATE INDEX IF NOT EXISTS idx_data_lineage_dest ON data_lineage(destination_asset_id);
CREATE INDEX IF NOT EXISTS idx_data_lineage_type ON data_lineage(transformation_type);

CREATE INDEX IF NOT EXISTS idx_access_policies_level ON access_policies(classification_level);
CREATE INDEX IF NOT EXISTS idx_access_policies_active ON access_policies(active);

CREATE INDEX IF NOT EXISTS idx_retention_policies_level ON retention_policies(classification_level);
CREATE INDEX IF NOT EXISTS idx_retention_policies_category ON retention_policies(data_category);

CREATE INDEX IF NOT EXISTS idx_audit_logs_entity ON audit_logs(entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_user ON audit_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_timestamp ON audit_logs(timestamp);
CREATE INDEX IF NOT EXISTS idx_audit_logs_action ON audit_logs(action);

CREATE INDEX IF NOT EXISTS idx_legal_holds_active ON legal_holds(active);
CREATE INDEX IF NOT EXISTS idx_legal_holds_case ON legal_holds(case_reference);

-- Insert default retention policies
INSERT INTO retention_policies (id, name, description, classification_level, retention_days, deletion_method, legal_hold_exempt)
VALUES
    ('retention-public', 'Public Data Retention', '1-year retention for public data with soft delete', 'public', 365, 'soft', false),
    ('retention-internal', 'Internal Data Retention', '3-year retention for internal operational data', 'internal', 1095, 'soft', false),
    ('retention-confidential', 'Confidential Data Retention', '5-year retention for confidential data with hard delete', 'confidential', 1825, 'hard', false),
    ('retention-restricted', 'Restricted Data Retention', '7-year retention for restricted data (GDPR compliance)', 'restricted', 2555, 'hard', false),
    ('retention-financial', 'Financial Data Retention', '7-year retention for financial records (tax compliance)', 'confidential', 2555, 'hard', false)
ON CONFLICT (id) DO NOTHING;

-- Insert default access policies
INSERT INTO access_policies (id, name, description, classification_level, allowed_roles, conditions, active)
VALUES
    ('policy-public', 'Public Data Access', 'Allows authenticated users to access public data', 'public', ARRAY['user', 'employee', 'admin'], '[]', true),
    ('policy-internal', 'Internal Data Access', 'Allows only employees to access internal data', 'internal', ARRAY['employee', 'admin'], '[]', true),
    ('policy-confidential', 'Confidential Data Access', 'Restricted access to specific departments for confidential data', 'confidential', ARRAY['admin', 'manager', 'compliance'], '[{"field":"department","operator":"in","value":["finance","hr","legal","operations"]}]', true),
    ('policy-restricted', 'Restricted Data Access', 'Only data owners and compliance officers can access restricted data', 'restricted', ARRAY['admin', 'compliance'], '[{"field":"is_data_owner","operator":"equals","value":true}]', true)
ON CONFLICT (id) DO NOTHING;

-- Create function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create triggers for updated_at
CREATE TRIGGER update_data_assets_updated_at BEFORE UPDATE ON data_assets
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_access_policies_updated_at BEFORE UPDATE ON access_policies
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_retention_policies_updated_at BEFORE UPDATE ON retention_policies
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
