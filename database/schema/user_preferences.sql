-- User Preferences
CREATE TABLE user_preferences (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES user_profiles(id) ON DELETE CASCADE,
    preferred_vendors TEXT[], -- array of UUID strings
    preferred_categories TEXT[], -- array of category names
    preferred_brands TEXT[],
    preferred_price_min DECIMAL,
    preferred_price_max DECIMAL,
    oem_vs_aftermarket VARCHAR(50),
    sort_by_default VARCHAR(50) DEFAULT 'relevance',
    search_refinement_style VARCHAR(50) DEFAULT 'simple',
    personalization_enabled BOOLEAN DEFAULT true,
    personalization_level VARCHAR(50) DEFAULT 'medium',
    data_sharing_consent BOOLEAN DEFAULT true,
    analytics_tracking BOOLEAN DEFAULT true,
    marketing_emails BOOLEAN DEFAULT true,
    preferred_contact_method VARCHAR(50),
    communication_frequency VARCHAR(50) DEFAULT 'weekly',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(user_id)
);