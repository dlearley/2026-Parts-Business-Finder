"""
Database initialization script for AI-powered parts search system.
"""
-- Create extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "vector";

-- Create schemas for better organization
CREATE SCHEMA IF NOT EXISTS ai_services;
CREATE SCHEMA IF NOT EXISTS user_data;
CREATE SCHEMA IF NOT EXISTS analytics;

-- Set search path
SET search_path TO public, ai_services, user_data, analytics;

-- Users table
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    email VARCHAR(320) UNIQUE NOT NULL,
    username VARCHAR(50) UNIQUE,
    full_name VARCHAR(200),
    industry VARCHAR(100),
    company_size VARCHAR(50),
    preferred_currency VARCHAR(3) DEFAULT 'USD',
    embedding_vector vector(384), -- For recommendation engine
    created_at TIMESTAMPTZ DEFAULT NOW(),
    last_login TIMESTAMPTZ,
    is_active BOOLEAN DEFAULT true
);

-- Parts table
CREATE TABLE IF NOT EXISTS parts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(500) NOT NULL,
    description TEXT,
    category VARCHAR(50) NOT NULL,
    subcategory VARCHAR(100),
    specifications JSONB DEFAULT '{}',
    manufacturer VARCHAR(200),
    part_number VARCHAR(100),
    sku VARCHAR(100) UNIQUE,
    price DECIMAL(10,2),
    currency VARCHAR(3) DEFAULT 'USD',
    availability VARCHAR(50) DEFAULT 'in_stock',
    weight DECIMAL(8,3),
    dimensions VARCHAR(100),
    color VARCHAR(50),
    image_url VARCHAR(1000),
    embedding_vector vector(384), -- For similarity search
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    is_active BOOLEAN DEFAULT true
);

-- Part vendors table
CREATE TABLE IF NOT EXISTS part_vendors (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    part_id UUID REFERENCES parts(id) ON DELETE CASCADE,
    vendor_name VARCHAR(200) NOT NULL,
    vendor_part_number VARCHAR(100),
    price DECIMAL(10,2) NOT NULL,
    currency VARCHAR(3) DEFAULT 'USD',
    minimum_order_quantity INTEGER DEFAULT 1,
    stock_quantity INTEGER,
    lead_time_days INTEGER,
    availability VARCHAR(50) DEFAULT 'in_stock',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Search queries table
CREATE TABLE IF NOT EXISTS search_queries (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES users(id),
    original_query TEXT NOT NULL,
    processed_query TEXT,
    query_type VARCHAR(50) NOT NULL,
    intent VARCHAR(100),
    entities JSONB,
    confidence_score DECIMAL(3,2),
    results_count INTEGER DEFAULT 0,
    response_time_ms INTEGER,
    selected_result_id UUID REFERENCES parts(id),
    session_id VARCHAR(100),
    conversation_turn INTEGER DEFAULT 1,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- User behaviors table
CREATE TABLE IF NOT EXISTS user_behaviors (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES users(id),
    part_id UUID REFERENCES parts(id),
    behavior_type VARCHAR(50) NOT NULL,
    value DECIMAL(10,2),
    metadata JSONB,
    session_id VARCHAR(100),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Part similarities table
CREATE TABLE IF NOT EXISTS part_similarities (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    part_a_id UUID REFERENCES parts(id) ON DELETE CASCADE,
    part_b_id UUID REFERENCES parts(id) ON DELETE CASCADE,
    similarity_type VARCHAR(50) NOT NULL,
    similarity_score DECIMAL(3,2) NOT NULL,
    confidence_score DECIMAL(3,2) NOT NULL,
    explanation TEXT,
    matching_attributes JSONB,
    is_verified BOOLEAN DEFAULT false,
    created_by VARCHAR(100),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(part_a_id, part_b_id, similarity_type)
);

-- Recommendations table
CREATE TABLE IF NOT EXISTS recommendations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES users(id) NOT NULL,
    part_id UUID REFERENCES parts(id) NOT NULL,
    recommendation_type VARCHAR(50) NOT NULL,
    score DECIMAL(3,2) NOT NULL,
    confidence DECIMAL(3,2) NOT NULL,
    context JSONB,
    explanation TEXT,
    clicked BOOLEAN DEFAULT false,
    converted BOOLEAN DEFAULT false,
    clicked_at TIMESTAMPTZ,
    converted_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Chat conversations table
CREATE TABLE IF NOT EXISTS chat_conversations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES users(id),
    session_id VARCHAR(100) NOT NULL,
    channel VARCHAR(50) NOT NULL,
    status VARCHAR(50) DEFAULT 'active',
    resolved_by_bot BOOLEAN DEFAULT false,
    escalated_to_human BOOLEAN DEFAULT false,
    total_messages INTEGER DEFAULT 0,
    satisfaction_rating INTEGER,
    resolution_time_seconds INTEGER,
    started_at TIMESTAMPTZ DEFAULT NOW(),
    ended_at TIMESTAMPTZ,
    last_activity TIMESTAMPTZ DEFAULT NOW()
);

-- Chat messages table
CREATE TABLE IF NOT EXISTS chat_messages (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    conversation_id UUID REFERENCES chat_conversations(id) ON DELETE CASCADE,
    message_type VARCHAR(20) NOT NULL,
    content TEXT NOT NULL,
    intent VARCHAR(100),
    entities JSONB,
    confidence_score DECIMAL(3,2),
    response_time_ms INTEGER,
    bot_response TEXT,
    escalation_triggered BOOLEAN DEFAULT false,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Image searches table
CREATE TABLE IF NOT EXISTS image_searches (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES users(id),
    original_filename VARCHAR(500),
    file_size INTEGER,
    image_format VARCHAR(20),
    identified_part_id UUID REFERENCES parts(id),
    confidence_score DECIMAL(3,2),
    alternative_matches JSONB,
    extracted_text TEXT,
    detected_part_numbers JSONB,
    processing_time_ms INTEGER,
    error_message TEXT,
    auto_delete_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- A/B tests table
CREATE TABLE IF NOT EXISTS ab_tests (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    test_name VARCHAR(200) UNIQUE NOT NULL,
    description TEXT,
    test_type VARCHAR(50) NOT NULL,
    control_config JSONB NOT NULL,
    test_config JSONB NOT NULL,
    traffic_split DECIMAL(3,2) DEFAULT 0.5,
    status VARCHAR(50) DEFAULT 'draft',
    start_date TIMESTAMPTZ,
    end_date TIMESTAMPTZ,
    control_metrics JSONB,
    test_metrics JSONB,
    significance_score DECIMAL(3,2),
    winner VARCHAR(20),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    created_by VARCHAR(100)
);

-- Model performance table
CREATE TABLE IF NOT EXISTS model_performance (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    model_name VARCHAR(200) NOT NULL,
    model_version VARCHAR(50) NOT NULL,
    model_type VARCHAR(50) NOT NULL,
    accuracy DECIMAL(4,3),
    precision DECIMAL(4,3),
    recall DECIMAL(4,3),
    f1_score DECIMAL(4,3),
    user_satisfaction DECIMAL(3,2),
    conversion_rate DECIMAL(4,3),
    response_time_ms DECIMAL(8,2),
    prediction_drift DECIMAL(4,3),
    data_drift DECIMAL(4,3),
    evaluation_date TIMESTAMPTZ DEFAULT NOW(),
    sample_size INTEGER,
    evaluation_method VARCHAR(100),
    UNIQUE(model_name, model_version, evaluation_date)
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_industry ON users(industry);
CREATE INDEX IF NOT EXISTS idx_parts_name ON parts(name);
CREATE INDEX IF NOT EXISTS idx_parts_category ON parts(category);
CREATE INDEX IF NOT EXISTS idx_parts_manufacturer ON parts(manufacturer);
CREATE INDEX IF NOT EXISTS idx_parts_price ON parts(price);
CREATE INDEX IF NOT EXISTS idx_part_vendors_part_id ON part_vendors(part_id);
CREATE INDEX IF NOT EXISTS idx_part_vendors_vendor_name ON part_vendors(vendor_name);
CREATE INDEX IF NOT EXISTS idx_search_queries_user_id ON search_queries(user_id);
CREATE INDEX IF NOT EXISTS idx_search_queries_session_id ON search_queries(session_id);
CREATE INDEX IF NOT EXISTS idx_search_queries_created_at ON search_queries(created_at);
CREATE INDEX IF NOT EXISTS idx_user_behaviors_user_id ON user_behaviors(user_id);
CREATE INDEX IF NOT EXISTS idx_user_behaviors_part_id ON user_behaviors(part_id);
CREATE INDEX IF NOT EXISTS idx_user_behaviors_behavior_type ON user_behaviors(behavior_type);
CREATE INDEX IF NOT EXISTS idx_part_similarities_part_a_id ON part_similarities(part_a_id);
CREATE INDEX IF NOT EXISTS idx_part_similarities_part_b_id ON part_similarities(part_b_id);
CREATE INDEX IF NOT EXISTS idx_recommendations_user_id ON recommendations(user_id);
CREATE INDEX IF NOT EXISTS idx_recommendations_part_id ON recommendations(part_id);
CREATE INDEX IF NOT EXISTS idx_chat_conversations_session_id ON chat_conversations(session_id);
CREATE INDEX IF NOT EXISTS idx_chat_conversations_user_id ON chat_conversations(user_id);
CREATE INDEX IF NOT EXISTS idx_chat_messages_conversation_id ON chat_messages(conversation_id);
CREATE INDEX IF NOT EXISTS idx_image_searches_user_id ON image_searches(user_id);

-- Create vector similarity indexes
CREATE INDEX IF NOT EXISTS idx_parts_embedding_vector ON parts USING ivfflat (embedding_vector vector_cosine_ops) WITH (lists = 100);
CREATE INDEX IF NOT EXISTS idx_users_embedding_vector ON users USING ivfflat (embedding_vector vector_cosine_ops) WITH (lists = 100);

-- Create full-text search indexes
CREATE INDEX IF NOT EXISTS idx_parts_name_fts ON parts USING gin(to_tsvector('english', name));
CREATE INDEX IF NOT EXISTS idx_parts_description_fts ON parts USING gin(to_tsvector('english', description));
CREATE INDEX IF NOT EXISTS idx_parts_name_description_fts ON parts USING gin(to_tsvector('english', name || ' ' || COALESCE(description, '')));

-- Create function for updating updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Create triggers for updated_at
DROP TRIGGER IF EXISTS update_parts_updated_at ON parts;
CREATE TRIGGER update_parts_updated_at
    BEFORE UPDATE ON parts
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_part_vendors_updated_at ON part_vendors;
CREATE TRIGGER update_part_vendors_updated_at
    BEFORE UPDATE ON part_vendors
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- Insert sample data
INSERT INTO users (id, email, username, full_name, industry, company_size, preferred_currency) VALUES
('550e8400-e29b-41d4-a716-446655440001', 'test@example.com', 'testuser', 'Test User', 'Electronics', 'Small Business', 'USD'),
('550e8400-e29b-41d4-a716-446655440002', 'engineer@example.com', 'engineer', 'John Engineer', 'Automotive', 'Enterprise', 'USD')
ON CONFLICT (email) DO NOTHING;

INSERT INTO parts (id, name, description, category, subcategory, manufacturer, part_number, sku, price, currency, availability, weight, dimensions, specifications) VALUES
('660e8400-e29b-41d4-a716-446655440001', 'Arduino Uno R3 Microcontroller Board', 'Arduino Uno R3 development board with ATmega328P microcontroller', 'electronic_component', 'microcontroller', 'Arduino', 'A000066', 'ARD-UNO-R3', 25.00, 'USD', 'in_stock', 25.0, '68.6 x 53.4 mm', '{"voltage": 5.0, "current": 0.04, "memory_flash": 32, "memory_sram": 2, "digital_pins": 14, "analog_pins": 6}'),
('660e8400-e29b-41d4-a716-446655440002', 'Raspberry Pi 4 Model B 4GB', 'Raspberry Pi 4 Model B single-board computer with 4GB RAM', 'electronic_component', 'single_board_computer', 'Raspberry Pi Foundation', 'RPI4-MODBP-4GB', 'RPI-4B-4GB', 75.00, 'USD', 'in_stock', 46.0, '85 x 56 mm', '{"voltage": 5.0, "processor": "Broadcom BCM2711", "cores": 4, "ram": 4, "usb_ports": 4, "gpio_pins": 40}'),
('660e8400-e29b-41d4-a716-446655440003', 'ESP32 Development Board', 'ESP32-WROOM-32 development board with WiFi and Bluetooth', 'electronic_component', 'microcontroller', 'Espressif', 'ESP32-WROOM-32', 'ESP32-DEV', 12.50, 'USD', 'in_stock', 10.0, '55 x 26 mm', '{"voltage": 3.3, "current": 0.16, "wifi": "802.11 b/g/n", "bluetooth": "4.2", "flash_memory": 4, "ram": 0.5}')
ON CONFLICT (id) DO NOTHING;

-- Grant permissions
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO ai_user;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO ai_user;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO ai_user;

-- Create views for common queries
CREATE OR REPLACE VIEW popular_parts AS
SELECT 
    p.*,
    COUNT(ub.id) as interaction_count,
    COUNT(CASE WHEN ub.behavior_type = 'purchase' THEN 1 END) as purchase_count
FROM parts p
LEFT JOIN user_behaviors ub ON p.id = ub.part_id
WHERE p.is_active = true
GROUP BY p.id
ORDER BY interaction_count DESC, purchase_count DESC;

CREATE OR REPLACE VIEW user_recommendations_summary AS
SELECT 
    r.user_id,
    COUNT(r.id) as total_recommendations,
    COUNT(CASE WHEN r.clicked = true THEN 1 END) as clicked_count,
    COUNT(CASE WHEN r.converted = true THEN 1 END) as converted_count,
    AVG(r.confidence) as avg_confidence
FROM recommendations r
GROUP BY r.user_id;

-- Final message
SELECT 'Database initialization completed successfully!' as status;