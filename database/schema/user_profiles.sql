-- Extended User Profile
CREATE TABLE user_profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(255) UNIQUE NOT NULL,
    username VARCHAR(100) UNIQUE,
    phone VARCHAR(20),
    first_name VARCHAR(100),
    last_name VARCHAR(100),
    account_type VARCHAR(50), -- 'individual', 'business', 'mechanic', 'fleet'
    business_name VARCHAR(255),
    business_category VARCHAR(100),
    language VARCHAR(10) DEFAULT 'en',
    timezone VARCHAR(50),
    currency VARCHAR(3) DEFAULT 'USD',
    verified BOOLEAN DEFAULT false,
    verified_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_email (email),
    INDEX idx_username (username)
);