-- Saved Searches
CREATE TABLE saved_searches (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES user_profiles(id) ON DELETE CASCADE,
    name VARCHAR(255),
    query TEXT,
    filters JSONB, -- flexible filter structure
    notify_on_new_results BOOLEAN DEFAULT false,
    notify_on_price_drop BOOLEAN DEFAULT false,
    notification_email VARCHAR(255),
    result_count INT DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    last_executed TIMESTAMP,
    INDEX idx_user_id (user_id),
    INDEX idx_created_at (created_at)
);