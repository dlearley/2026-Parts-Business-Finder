-- User Segments (Recalculated daily)
CREATE TABLE user_segments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES user_profiles(id) ON DELETE CASCADE,
    customer_type VARCHAR(50),
    purchase_frequency VARCHAR(50),
    spend_level VARCHAR(50),
    engagement_score NUMERIC(5,2),
    lifetime_value_segment VARCHAR(50),
    churn_risk VARCHAR(50),
    interested_categories JSONB, -- array of {category, score}
    vehicle_preferences JSONB, -- array of {make, frequency}
    calculated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    valid_until TIMESTAMP,
    INDEX idx_user_id (user_id),
    INDEX idx_engagement_score (engagement_score),
    INDEX idx_spend_level (spend_level)
);