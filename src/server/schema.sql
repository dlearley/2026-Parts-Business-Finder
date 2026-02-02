-- Vendor Intelligence Module Database Schema
-- This implements the comprehensive vendor management system from Phase 16.3

-- Vendor Profiles & Metadata
CREATE TABLE vendors (
    vendor_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(255) NOT NULL,
    country VARCHAR(100),
    contact_email VARCHAR(255),
    contact_phone VARCHAR(20),
    payment_terms VARCHAR(50), -- 'net30', 'net60', '2/10 net30'
    website VARCHAR(255),
    established_year INT,
    employee_count INT,
    certifications TEXT[], -- 'ISO9001', 'RoHS', etc.
    status VARCHAR(20) DEFAULT 'active', -- 'active', 'inactive', 'suspended'
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Vendor Scorecards (Updated daily)
CREATE TABLE vendor_scorecards (
    scorecard_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    vendor_id UUID NOT NULL REFERENCES vendors(vendor_id) ON DELETE CASCADE,
    overall_score NUMERIC(5,2) CHECK (overall_score >= 0 AND overall_score <= 100),
    quality_score NUMERIC(5,2) CHECK (quality_score >= 0 AND quality_score <= 100),
    reliability_score NUMERIC(5,2) CHECK (reliability_score >= 0 AND reliability_score <= 100),
    responsiveness_score NUMERIC(5,2) CHECK (responsiveness_score >= 0 AND responsiveness_score <= 100),
    price_score NUMERIC(5,2) CHECK (price_score >= 0 AND price_score <= 100),
    growth_score NUMERIC(5,2) CHECK (growth_score >= 0 AND growth_score <= 100),
    tier VARCHAR(20) CHECK (tier IN ('platinum', 'gold', 'silver', 'bronze')),
    trend VARCHAR(20) CHECK (trend IN ('improving', 'stable', 'declining')),
    calculated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    valid_until TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(vendor_id, calculated_at)
);

-- Vendor Performance Metrics (Fact Table)
CREATE TABLE vendor_performance_daily (
    id BIGSERIAL PRIMARY KEY,
    vendor_id UUID NOT NULL REFERENCES vendors(vendor_id) ON DELETE CASCADE,
    date DATE NOT NULL,
    on_time_delivery_pct NUMERIC(5,2) CHECK (on_time_delivery_pct >= 0 AND on_time_delivery_pct <= 100),
    average_lead_time_days NUMERIC(5,2),
    availability_pct NUMERIC(5,2) CHECK (availability_pct >= 0 AND availability_pct <= 100),
    defect_rate_pct NUMERIC(5,2) CHECK (defect_rate_pct >= 0 AND defect_rate_pct <= 100),
    return_rate_pct NUMERIC(5,2) CHECK (return_rate_pct >= 0 AND return_rate_pct <= 100),
    response_time_hours NUMERIC(5,2),
    resolution_time_hours NUMERIC(5,2),
    orders_shipped INT DEFAULT 0,
    orders_on_time INT DEFAULT 0,
    defective_items INT DEFAULT 0,
    returned_items INT DEFAULT 0,
    revenue DECIMAL(15,2) DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(vendor_id, date)
);

-- Vendor Pricing Data
CREATE TABLE vendor_pricing_history (
    id BIGSERIAL PRIMARY KEY,
    vendor_id UUID NOT NULL REFERENCES vendors(vendor_id) ON DELETE CASCADE,
    part_id VARCHAR(255) NOT NULL,
    part_name VARCHAR(255),
    category VARCHAR(100),
    price DECIMAL(10,2) NOT NULL CHECK (price > 0),
    effective_date DATE NOT NULL,
    expired_date DATE,
    discount_pct NUMERIC(5,2) DEFAULT 0,
    moq INT, -- Minimum Order Quantity
    currency VARCHAR(3) DEFAULT 'USD',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Vendor Contracts
CREATE TABLE vendor_contracts (
    contract_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    vendor_id UUID NOT NULL REFERENCES vendors(vendor_id) ON DELETE CASCADE,
    contract_name VARCHAR(255) NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    payment_terms VARCHAR(50),
    volume_commitment INT, -- units/year
    price_freeze_until DATE,
    penalty_clause TEXT,
    status VARCHAR(50) DEFAULT 'active' CHECK (status IN ('active', 'expired', 'terminated', 'pending')),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Vendor Issues & Escalations
CREATE TABLE vendor_issues (
    issue_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    vendor_id UUID NOT NULL REFERENCES vendors(vendor_id) ON DELETE CASCADE,
    issue_type VARCHAR(50) NOT NULL CHECK (issue_type IN ('quality', 'delivery', 'pricing', 'communication', 'compliance', 'other')),
    severity VARCHAR(20) NOT NULL CHECK (severity IN ('critical', 'high', 'medium', 'low')),
    title VARCHAR(255) NOT NULL,
    description TEXT,
    status VARCHAR(50) DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'resolved', 'escalated', 'closed')),
    reported_by VARCHAR(100),
    assigned_to VARCHAR(100),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    resolved_at TIMESTAMP,
    resolution_notes TEXT,
    resolution_time_hours NUMERIC(8,2)
);

-- Vendor Risk Assessment
CREATE TABLE vendor_risk_scores (
    risk_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    vendor_id UUID NOT NULL REFERENCES vendors(vendor_id) ON DELETE CASCADE,
    overall_risk_score NUMERIC(5,2) CHECK (overall_risk_score >= 0 AND overall_risk_score <= 100),
    concentration_risk NUMERIC(5,2),
    quality_risk NUMERIC(5,2),
    delivery_risk NUMERIC(5,2),
    financial_risk NUMERIC(5,2),
    geopolitical_risk NUMERIC(5,2),
    risk_factors TEXT[],
    recommendations TEXT[],
    assessed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(vendor_id, assessed_at)
);

-- Vendor Sourcing Decisions
CREATE TABLE vendor_sourcing_rules (
    rule_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    category VARCHAR(255) NOT NULL,
    primary_vendor_id UUID REFERENCES vendors(vendor_id),
    backup_vendor_id UUID REFERENCES vendors(vendor_id),
    preferred_vendor_id UUID REFERENCES vendors(vendor_id),
    min_quality_score NUMERIC(5,2) DEFAULT 70,
    min_reliability_score NUMERIC(5,2) DEFAULT 70,
    max_lead_time_days INT DEFAULT 30,
    max_price_variance_pct NUMERIC(5,2) DEFAULT 10,
    active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Vendor Orders (for performance tracking)
CREATE TABLE vendor_orders (
    order_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    vendor_id UUID NOT NULL REFERENCES vendors(vendor_id) ON DELETE CASCADE,
    order_number VARCHAR(100) UNIQUE NOT NULL,
    order_date DATE NOT NULL,
    promised_delivery_date DATE,
    actual_delivery_date DATE,
    order_value DECIMAL(15,2),
    order_status VARCHAR(50) CHECK (order_status IN ('pending', 'confirmed', 'shipped', 'delivered', 'cancelled')),
    parts_count INT DEFAULT 0,
    defective_parts_count INT DEFAULT 0,
    returned_parts_count INT DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create indexes for performance
CREATE INDEX idx_vendors_status ON vendors(status);
CREATE INDEX idx_vendor_scorecards_vendor_calculated ON vendor_scorecards(vendor_id, calculated_at DESC);
CREATE INDEX idx_vendor_performance_vendor_date ON vendor_performance_daily(vendor_id, date DESC);
CREATE INDEX idx_vendor_pricing_vendor_part ON vendor_pricing_history(vendor_id, part_id);
CREATE INDEX idx_vendor_contracts_vendor ON vendor_contracts(vendor_id, status);
CREATE INDEX idx_vendor_issues_vendor_status ON vendor_issues(vendor_id, status);
CREATE INDEX idx_vendor_risk_vendor_assessed ON vendor_risk_scores(vendor_id, assessed_at DESC);
CREATE INDEX idx_vendor_orders_vendor_date ON vendor_orders(vendor_id, order_date DESC);

-- Insert sample data for demonstration
INSERT INTO vendors (name, country, contact_email, contact_phone, payment_terms, website, established_year, employee_count, certifications) VALUES
('ABC Parts Corp', 'USA', 'contact@abcparts.com', '+1-555-0101', 'net30', 'https://abcparts.com', 1985, 250, ARRAY['ISO9001', 'TS16949']),
('Global Manufacturing Ltd', 'China', 'sales@globalmfg.com', '+86-21-1234-5678', 'net60', 'https://globalmfg.com', 1992, 1200, ARRAY['ISO9001', 'ISO14001']),
('Precision Components Inc', 'Germany', 'info@precisioncomp.de', '+49-30-1234-5678', '2/10 net30', 'https://precisioncomp.com', 1978, 180, ARRAY['ISO9001', 'RoHS', 'REACH']),
('Rapid Solutions LLC', 'Mexico', 'orders@rapidsolutions.mx', '+52-55-1234-5678', 'net45', 'https://rapidsolutions.com', 2005, 450, ARRAY['ISO9001']),
('TechParts International', 'Taiwan', 'support@techparts.com.tw', '+886-2-1234-5678', 'net30', 'https://techparts.com', 1998, 800, ARRAY['ISO9001', 'ISO14001']);

-- Insert sample vendor orders for performance tracking
INSERT INTO vendor_orders (vendor_id, order_number, order_date, promised_delivery_date, actual_delivery_date, order_value, order_status, parts_count, defective_parts_count, returned_parts_count)
SELECT 
    v.vendor_id,
    'ORD-' || LPAD((ROW_NUMBER() OVER())::text, 6, '0'),
    '2024-01-01'::date + (RANDOM() * 330)::int,
    '2024-01-01'::date + (RANDOM() * 330)::int + 14,
    '2024-01-01'::date + (RANDOM() * 330)::int + 15 + (RANDOM() * 5)::int,
    (RANDOM() * 10000 + 1000)::numeric(15,2),
    CASE WHEN RANDOM() > 0.05 THEN 'delivered' ELSE 'cancelled' END,
    (RANDOM() * 100 + 10)::int,
    (RANDOM() * 5)::int,
    (RANDOM() * 3)::int
FROM vendors v, generate_series(1, 50);

-- Update trigger for updated_at
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_vendors_updated_at BEFORE UPDATE ON vendors
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_vendor_contracts_updated_at BEFORE UPDATE ON vendor_contracts
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_vendor_orders_updated_at BEFORE UPDATE ON vendor_orders
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();