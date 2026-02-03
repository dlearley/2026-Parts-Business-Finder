-- User Vehicles
CREATE TABLE user_vehicles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES user_profiles(id) ON DELETE CASCADE,
    name VARCHAR(100),
    year INT,
    make VARCHAR(100),
    model VARCHAR(100),
    trim VARCHAR(100),
    body_type VARCHAR(50),
    engine_type VARCHAR(50),
    vin VARCHAR(50),
    license_plate VARCHAR(20),
    color VARCHAR(50),
    mileage INT,
    is_primary BOOLEAN DEFAULT false,
    added_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    last_compatible_parts_sync TIMESTAMP,
    compatible_parts_count INT DEFAULT 0,
    INDEX idx_user_id (user_id),
    INDEX idx_vin (vin),
    INDEX idx_make_model (make, model)
);