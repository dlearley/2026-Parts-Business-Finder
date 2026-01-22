-- =====================================================
-- 2026 Parts Business Finder - Indexing Strategy
-- Comprehensive indexing for optimal query performance
-- =====================================================

-- Enable necessary extensions
CREATE EXTENSION IF NOT EXISTS btree_gist;
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS unaccent;

-- =====================================================
-- ORGANIZATIONS INDEXES
-- =====================================================

-- Primary and foreign key indexes
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_organizations_id ON organizations(id);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_organizations_plan ON organizations(plan);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_organizations_created_at ON organizations(created_at DESC);

-- Composite indexes for common query patterns
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_organizations_plan_status ON organizations(plan, status) WHERE deleted_at IS NULL;
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_organizations_created_plan ON organizations(created_at DESC, plan);

-- Functional indexes for case-insensitive searches
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_organizations_lower_email ON organizations(LOWER(email));
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_organizations_lower_name ON organizations(LOWER(name));

-- =====================================================
-- LEADS INDEXES
-- =====================================================

-- Primary and foreign key indexes
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_leads_id ON leads(id);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_leads_organization_id ON leads(organization_id);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_leads_owner_id ON leads(owner_id);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_leads_created_at ON leads(created_at DESC);

-- Status and priority indexes with partial conditions
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_leads_status_created ON leads(status, created_at DESC) WHERE deleted_at IS NULL;
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_leads_status_owner ON leads(status, owner_id) WHERE deleted_at IS NULL;
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_leads_priority_created ON leads(priority, created_at DESC) WHERE deleted_at IS NULL;

-- Composite indexes for lead filtering
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_leads_org_status_created ON leads(organization_id, status, created_at DESC) WHERE deleted_at IS NULL;
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_leads_owner_status_created ON leads(owner_id, status, created_at DESC) WHERE deleted_at IS NULL;

-- Partial indexes for active leads only
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_leads_active_status ON leads(status) WHERE deleted_at IS NULL;
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_leads_high_priority ON leads(id) WHERE deleted_at IS NULL AND priority IN ('high', 'urgent');

-- Full-text search indexes for leads
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_leads_full_text_search ON leads USING GIN(
  to_tsvector('english', unaccent(name) || ' ' || unaccent(COALESCE(email, '')) || ' ' || unaccent(COALESCE(phone, '')))
);

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_leads_name_trigram ON leads USING GIN(name gin_trgm_ops);

-- Functional indexes for case-insensitive email searches
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_leads_lower_email ON leads(LOWER(email)) WHERE deleted_at IS NULL;
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_leads_lower_name ON leads(LOWER(name)) WHERE deleted_at IS NULL;

-- Lead source and medium tracking
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_leads_source_created ON leads(source, created_at DESC) WHERE deleted_at IS NULL;
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_leads_medium_source ON leads(medium, source) WHERE deleted_at IS NULL;

-- =====================================================
-- DEALS INDEXES
-- =====================================================

-- Primary and foreign key indexes
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_deals_id ON deals(id);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_deals_organization_id ON deals(organization_id);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_deals_owner_id ON deals(owner_id);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_deals_primary_contact_id ON deals(primary_contact_id);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_deals_created_at ON deals(created_at DESC);

-- Stage-based indexes with partial conditions
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_deals_stage_created ON deals(stage, created_at DESC) WHERE deleted_at IS NULL;
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_deals_stage_value ON deals(stage, value DESC) WHERE deleted_at IS NULL;

-- Composite indexes for common deal queries
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_deals_org_status ON deals(organization_id, stage) WHERE deleted_at IS NULL;
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_deals_owner_status ON deals(owner_id, stage) WHERE deleted_at IS NULL;
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_deals_org_stage_created ON deals(organization_id, stage, created_at DESC) WHERE deleted_at IS NULL;

-- Deal value and probability indexes
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_deals_value_created ON deals(value DESC, created_at DESC) WHERE deleted_at IS NULL;
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_deals_probability_value ON deals(probability, value) WHERE deleted_at IS NULL;

-- Partial indexes for active deals
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_deals_active_stage ON deals(stage) WHERE deleted_at IS NULL AND stage NOT IN ('closed_won', 'closed_lost');
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_deals_won_organization ON deals(organization_id) WHERE deleted_at IS NULL AND stage = 'closed_won';
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_deals_high_value ON deals(id) WHERE deleted_at IS NULL AND value >= 10000;

-- Full-text search indexes for deals
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_deals_full_text_search ON deals USING GIN(
  to_tsvector('english', unaccent(title) || ' ' || unaccent(COALESCE(description, '')))
);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_deals_title_trigram ON deals USING GIN(title gin_trgm_ops);

-- Date-based indexes for closed deals
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_deals_closed_at ON deals(closed_at DESC) WHERE deleted_at IS NULL AND closed_at IS NOT NULL;
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_deals_stage_closed ON deals(stage, closed_at DESC) WHERE deleted_at IS NULL AND closed_at IS NOT NULL;

-- =====================================================
-- CONTACTS INDEXES
-- =====================================================

-- Primary and foreign key indexes
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_contacts_id ON contacts(id);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_contacts_organization_id ON contacts(organization_id);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_contacts_created_at ON contacts(created_at DESC);

-- Contact type and role indexes
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_contacts_type_created ON contacts(type, created_at DESC) WHERE deleted_at IS NULL;
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_contacts_role_type ON contacts(role, type) WHERE deleted_at IS NULL;

-- Composite indexes for contact queries
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_contacts_org_type ON contacts(organization_id, type) WHERE deleted_at IS NULL;
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_contacts_org_created ON contacts(organization_id, created_at DESC) WHERE deleted_at IS NULL;

-- Functional indexes for case-insensitive searches
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_contacts_lower_email ON contacts(LOWER(email)) WHERE deleted_at IS NULL;
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_contacts_lower_name ON contacts(LOWER(name)) WHERE deleted_at IS NULL;

-- Full-text search indexes for contacts
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_contacts_full_text_search ON contacts USING GIN(
  to_tsvector('english', unaccent(name) || ' ' || unaccent(COALESCE(email, '')) || ' ' || unaccent(COALESCE(phone, '')))
);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_contacts_name_trigram ON contacts USING GIN(name gin_trgm_ops);

-- Company and title indexes
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_contacts_company_name ON contacts(company_name, LOWER(name)) WHERE deleted_at IS NULL;
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_contacts_title_created ON contacts(title, created_at DESC) WHERE deleted_at IS NULL;

-- =====================================================
-- ACTIVITIES INDEXES
-- =====================================================

-- Primary and foreign key indexes
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_activities_id ON activities(id);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_activities_organization_id ON activities(organization_id);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_activities_user_id ON activities(user_id);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_activities_entity_id_type ON activities(entity_id, entity_type);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_activities_created_at ON activities(created_at DESC);

-- Action-based indexes with partial conditions
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_activities_action_created ON activities(action, created_at DESC) WHERE deleted_at IS NULL;
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_activities_entity_type_created ON activities(entity_type, created_at DESC) WHERE deleted_at IS NULL;

-- Composite indexes for activity queries
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_activities_org_type_created ON activities(organization_id, entity_type, created_at DESC) WHERE deleted_at IS NULL;
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_activities_user_type_created ON activities(user_id, entity_type, created_at DESC) WHERE deleted_at IS NULL;
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_activities_entity_type_created ON activities(entity_type, created_at DESC) WHERE deleted_at IS NULL;

-- Partial indexes for recent activities
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_activities_recent ON activities(created_at DESC) WHERE deleted_at IS NULL AND created_at >= CURRENT_DATE - INTERVAL '30 days';

-- JSONB indexes for activity data
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_activities_data_gin ON activities USING GIN(data);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_activities_data_contains ON activities USING GIN(data jsonb_path_ops);

-- =====================================================
-- USERS INDEXES
-- =====================================================

-- Primary and foreign key indexes
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_users_id ON users(id);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_users_organization_id ON users(organization_id);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_users_created_at ON users(created_at DESC);

-- Status and role indexes
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_users_status_created ON users(status, created_at DESC) WHERE deleted_at IS NULL;
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_users_role_status ON users(role, status) WHERE deleted_at IS NULL;

-- Composite indexes for user queries
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_users_org_status ON users(organization_id, status) WHERE deleted_at IS NULL;
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_users_org_role ON users(organization_id, role) WHERE deleted_at IS NULL;

-- Functional indexes for case-insensitive searches
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_users_lower_email ON users(LOWER(email)) WHERE deleted_at IS NULL;
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_users_lower_name ON users(LOWER(full_name)) WHERE deleted_at IS NULL;

-- Login and activity tracking
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_users_last_login ON users(last_login_at DESC) WHERE deleted_at IS NULL;
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_users_invited_at ON users(invited_at DESC) WHERE deleted_at IS NULL;

-- =====================================================
-- NOTES INDEXES
-- =====================================================

-- Primary and foreign key indexes
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_notes_id ON notes(id);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_notes_entity_id_type ON notes(entity_id, entity_type);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_notes_user_id ON notes(user_id);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_notes_created_at ON notes(created_at DESC);

-- Content search indexes
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_notes_content_full_text ON notes USING GIN(
  to_tsvector('english', unaccent(content))
);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_notes_content_trigram ON notes USING GIN(content gin_trgm_ops);

-- =====================================================
-- FILE ATTACHMENTS INDEXES
-- =====================================================

-- Primary and foreign key indexes
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_file_attachments_id ON file_attachments(id);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_file_attachments_entity_id_type ON file_attachments(entity_id, entity_type);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_file_attachments_user_id ON file_attachments(user_id);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_file_attachments_created_at ON file_attachments(created_at DESC);

-- File type and size indexes
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_file_attachments_type_size ON file_attachments(file_type, file_size DESC);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_file_attachments_mime_type ON file_attachments(mime_type);

-- =====================================================
-- WEBHOOKS INDEXES
-- =====================================================

-- Primary and foreign key indexes
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_webhooks_id ON webhooks(id);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_webhooks_organization_id ON webhooks(organization_id);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_webhooks_created_at ON webhooks(created_at DESC);

-- Status and event indexes
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_webhooks_event_status ON webhooks(event_type, status);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_webhooks_active_created ON webhooks(created_at DESC) WHERE active = true;

-- =====================================================
-- AUDIT LOGS INDEXES
-- =====================================================

-- Primary and foreign key indexes
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_audit_logs_id ON audit_logs(id);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_audit_logs_organization_id ON audit_logs(organization_id);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_audit_logs_user_id ON audit_logs(user_id);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_audit_logs_entity_id_type ON audit_logs(entity_id, entity_type);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_audit_logs_created_at ON audit_logs(created_at DESC);

-- Action and resource indexes
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_audit_logs_action_created ON audit_logs(action, created_at DESC);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_audit_logs_resource_type ON audit_logs(resource_type, action) WHERE deleted_at IS NULL;

-- Composite indexes for audit queries
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_audit_logs_entity_type_created ON audit_logs(entity_type, created_at DESC) WHERE deleted_at IS NULL;
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_audit_logs_org_action_created ON audit_logs(organization_id, action, created_at DESC) WHERE deleted_at IS NULL;

-- =====================================================
-- PERFORMANCE ANALYSIS INDEXES
-- =====================================================

-- Index usage monitoring
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_pg_stat_statements_query ON pg_stat_statements(query);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_pg_stat_statements_mean_time ON pg_stat_statements(mean_time DESC);

-- Table size monitoring
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_pg_class_relname ON pg_class(relname);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_pg_namespace_nspname ON pg_namespace(nspname);

-- =====================================================
-- INDEX MAINTENANCE QUERIES
-- =====================================================

-- Check for unused indexes
DO $$
DECLARE
    r record;
    index_count integer := 0;
BEGIN
    FOR r IN (
        SELECT 
            schemaname,
            tablename,
            indexname,
            idx_scan
        FROM pg_stat_user_indexes 
        WHERE idx_scan = 0 
        AND schemaname = 'public'
        ORDER BY pg_size_pretty(pg_relation_size(schemaname||'.'||indexname)) DESC
    ) LOOP
        RAISE NOTICE 'Unused index: %.% (%) - Size: %', 
            r.schemaname, r.tablename, r.indexname,
            pg_size_pretty(pg_relation_size(r.schemaname||'.'||r.indexname));
        index_count := index_count + 1;
    END LOOP;
    
    RAISE NOTICE 'Total unused indexes: %', index_count;
END $$;

-- Analyze index bloat
SELECT 
    schemaname,
    tablename,
    indexname,
    pg_size_pretty(pg_relation_size(schemaname||'.'||indexname)) as index_size,
    pg_size_pretty(pg_total_relation_size(schemaname||'.'||tablename)) as table_size,
    ROUND(
        (pg_relation_size(schemaname||'.'||indexname)::float / 
         pg_total_relation_size(schemaname||'.'||tablename)::float) * 100, 2
    ) as index_size_percentage
FROM pg_stat_user_indexes 
WHERE schemaname = 'public'
ORDER BY pg_relation_size(schemaname||'.'||indexname) DESC;