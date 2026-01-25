-- Database initialization script for Parts Finder
-- This script sets up the database schema and initial data

-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pg_stat_statements";

-- Create table for monitoring failover tests
CREATE TABLE IF NOT EXISTS failover_test (
    id SERIAL PRIMARY KEY,
    timestamp TIMESTAMP DEFAULT NOW(),
    status VARCHAR(50) NOT NULL,
    description TEXT
);

-- Create table for testing write operations
CREATE TABLE IF NOT EXISTS write_test (
    id SERIAL PRIMARY KEY,
    timestamp TIMESTAMP DEFAULT NOW(),
    test_name VARCHAR(100),
    data JSONB
);

-- Create parts table (if not exists for application)
CREATE TABLE IF NOT EXISTS parts (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    part_number VARCHAR(100) UNIQUE NOT NULL,
    description TEXT,
    price DECIMAL(10, 2) NOT NULL,
    quantity INTEGER DEFAULT 0,
    category VARCHAR(100),
    manufacturer VARCHAR(100),
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Create index for performance
CREATE INDEX IF NOT EXISTS idx_parts_part_number ON parts(part_number);
CREATE INDEX IF NOT EXISTS idx_parts_category ON parts(category);
CREATE INDEX IF NOT EXISTS idx_parts_manufacturer ON parts(manufacturer);

-- Create quotes table
CREATE TABLE IF NOT EXISTS quotes (
    id SERIAL PRIMARY KEY,
    uuid UUID DEFAULT uuid_generate_v4(),
    email VARCHAR(255) NOT NULL,
    status VARCHAR(50) DEFAULT 'pending',
    total_amount DECIMAL(10, 2),
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Create quote items table
CREATE TABLE IF NOT EXISTS quote_items (
    id SERIAL PRIMARY KEY,
    quote_id INTEGER REFERENCES quotes(id) ON DELETE CASCADE,
    part_id INTEGER REFERENCES parts(id),
    quantity INTEGER NOT NULL,
    unit_price DECIMAL(10, 2),
    total_price DECIMAL(10, 2)
);

-- Create performance metrics table
CREATE TABLE IF NOT EXISTS performance_metrics (
    id SERIAL PRIMARY KEY,
    timestamp TIMESTAMP DEFAULT NOW(),
    metric_name VARCHAR(100) NOT NULL,
    metric_value DECIMAL(15, 4),
    tags JSONB
);

-- Create health check table
CREATE TABLE IF NOT EXISTS health_check (
    id SERIAL PRIMARY KEY,
    timestamp TIMESTAMP DEFAULT NOW(),
    status VARCHAR(20) NOT NULL,
    service VARCHAR(100) NOT NULL,
    details JSONB
);

-- Grant permissions
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO partsfinder;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO partsfinder;

-- Insert sample data for testing
INSERT INTO parts (name, part_number, description, price, quantity, category, manufacturer) VALUES
('Engine Oil Filter', 'OIL-FLT-001', 'High-performance oil filter for engines', 15.99, 100, 'Engine', 'ACME'),
('Brake Pads Set', 'BRK-PAD-002', 'Ceramic brake pads for front wheels', 45.99, 75, 'Brakes', 'BrakeMaster'),
('Air Filter', 'AIR-FLT-003', 'Premium air filter for improved air flow', 22.50, 120, 'Engine', 'AirFlow'),
('Battery 12V', 'BAT-12V-004', 'Maintenance-free 12V automotive battery', 89.99, 50, 'Electrical', 'PowerCell'),
('Spark Plug Set', 'SPK-PLG-005', 'Iridium spark plug set (4 pieces)', 35.99, 80, 'Ignition', 'IgnitePro'),
('Radiator', 'RAD-001-006', 'Aluminum radiator for cooling systems', 149.99, 30, 'Cooling', 'CoolTech'),
('Alternator', 'ALT-100-007', '100A alternator for most vehicles', 199.99, 25, 'Electrical', 'PowerGen'),
('Water Pump', 'WTR-PMP-008', 'High-flow water pump for engine cooling', 65.99, 60, 'Cooling', 'CoolTech'),
('Fuel Pump', 'FEL-PMP-009', 'Electric fuel pump for fuel injection', 125.99, 40, 'Fuel System', 'FuelMax'),
('Timing Belt', 'TIM-BLT-010', 'Durable timing belt for engine timing', 29.99, 90, 'Engine', 'BeltPro')
ON CONFLICT (part_number) DO NOTHING;

-- Insert sample performance metrics for testing
INSERT INTO performance_metrics (metric_name, metric_value, tags) VALUES
('request_count', 1000, '{"endpoint": "/api/v1/parts", "method": "GET"}'),
('response_time_p50', 45.5, '{"endpoint": "/api/v1/parts", "method": "GET"}'),
('response_time_p95', 120.3, '{"endpoint": "/api/v1/parts", "method": "GET"}'),
('response_time_p99', 250.7, '{"endpoint": "/api/v1/parts", "method": "GET"}'),
('error_rate', 0.5, '{"endpoint": "/api/v1/parts", "method": "GET"}')
ON CONFLICT DO NOTHING;

-- Create function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Create triggers for updated_at
CREATE TRIGGER update_parts_updated_at BEFORE UPDATE ON parts
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_quotes_updated_at BEFORE UPDATE ON quotes
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Create view for monitoring replication lag
CREATE OR REPLACE VIEW replication_lag AS
SELECT
    NOW() AS current_time,
    pg_last_xact_replay_timestamp() AS last_replay_time,
    EXTRACT(EPOCH FROM (NOW() - pg_last_xact_replay_timestamp())) AS lag_seconds;

-- Create view for database size monitoring
CREATE OR REPLACE VIEW database_size AS
SELECT
    pg_database.datname,
    pg_size_pretty(pg_database_size(pg_database.datname)) AS size,
    pg_database_size(pg_database.datname) AS size_bytes
FROM pg_database
WHERE pg_database.datname = 'partsfinder';

-- Create view for connection monitoring
CREATE OR REPLACE VIEW connection_stats AS
SELECT
    state,
    COUNT(*) AS connection_count,
    AVG(EXTRACT(EPOCH FROM (NOW() - query_start))) AS avg_query_duration
FROM pg_stat_activity
WHERE datname = 'partsfinder'
GROUP BY state;

-- Vacuum analyze to update statistics
VACUUM ANALYZE;

-- Log initialization
INSERT INTO health_check (status, service, details) VALUES
('OK', 'database-init', '{"message": "Database initialized successfully", "tables_created": true, "indexes_created": true}');
