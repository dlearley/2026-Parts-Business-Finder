-- Seed Demo Data for Analytics Dashboard
-- This script creates sample dashboards, alerts, and scheduled reports

-- Insert demo dashboards
INSERT INTO dashboards (id, name, description, dashboard_type, owner_id, config, is_template, created_at, updated_at)
VALUES 
  (
    '123e4567-e89b-12d3-a456-426614174001',
    'Executive Dashboard',
    'High-level KPIs for leadership including revenue, orders, and customer metrics',
    'executive',
    'demo-user',
    '{
      "widgets": [
        {"id": "w1", "type": "kpi_card", "title": "Total Revenue", "metric": "total_revenue", "position": {"x": 0, "y": 0, "w": 3, "h": 2}},
        {"id": "w2", "type": "kpi_card", "title": "Total Orders", "metric": "total_orders", "position": {"x": 3, "y": 0, "w": 3, "h": 2}},
        {"id": "w3", "type": "kpi_card", "title": "Avg Order Value", "metric": "average_order_value", "position": {"x": 6, "y": 0, "w": 3, "h": 2}},
        {"id": "w4", "type": "kpi_card", "title": "Active Customers", "metric": "active_customers", "position": {"x": 9, "y": 0, "w": 3, "h": 2}},
        {"id": "w5", "type": "line_chart", "title": "Revenue Trend", "metric": "total_revenue", "position": {"x": 0, "y": 2, "w": 6, "h": 4}},
        {"id": "w6", "type": "line_chart", "title": "Orders Trend", "metric": "total_orders", "position": {"x": 6, "y": 2, "w": 6, "h": 4}}
      ],
      "filters": {
        "date_range": "last_30_days"
      }
    }',
    true,
    NOW(),
    NOW()
  ),
  (
    '123e4567-e89b-12d3-a456-426614174002',
    'Parts Performance Dashboard',
    'Track parts popularity, conversion rates, and inventory',
    'parts',
    'demo-user',
    '{
      "widgets": [
        {"id": "w1", "type": "table", "title": "Top Parts", "metric": "trending_parts", "position": {"x": 0, "y": 0, "w": 12, "h": 4}},
        {"id": "w2", "type": "bar_chart", "title": "Parts by Category", "metric": "parts_by_category", "position": {"x": 0, "y": 4, "w": 6, "h": 4}},
        {"id": "w3", "type": "scatter_chart", "title": "Conversion Analysis", "metric": "parts_conversion", "position": {"x": 6, "y": 4, "w": 6, "h": 4}}
      ],
      "filters": {
        "date_range": "last_7_days",
        "category": "all"
      }
    }',
    true,
    NOW(),
    NOW()
  ),
  (
    '123e4567-e89b-12d3-a456-426614174003',
    'Search & Discovery Dashboard',
    'Monitor search trends, queries, and optimization opportunities',
    'search',
    'demo-user',
    '{
      "widgets": [
        {"id": "w1", "type": "kpi_card", "title": "Total Searches", "metric": "search_volume", "position": {"x": 0, "y": 0, "w": 4, "h": 2}},
        {"id": "w2", "type": "kpi_card", "title": "Conversion Rate", "metric": "conversion_rate", "position": {"x": 4, "y": 0, "w": 4, "h": 2}},
        {"id": "w3", "type": "kpi_card", "title": "Zero Results", "metric": "zero_result_searches", "position": {"x": 8, "y": 0, "w": 4, "h": 2}},
        {"id": "w4", "type": "table", "title": "Top Search Queries", "metric": "top_searches", "position": {"x": 0, "y": 2, "w": 6, "h": 4}},
        {"id": "w5", "type": "line_chart", "title": "Search Volume Trend", "metric": "search_volume", "position": {"x": 6, "y": 2, "w": 6, "h": 4}}
      ],
      "filters": {
        "date_range": "last_30_days"
      }
    }',
    true,
    NOW(),
    NOW()
  ),
  (
    '123e4567-e89b-12d3-a456-426614174004',
    'Customer Behavior Dashboard',
    'Analyze conversion funnels and customer journeys',
    'funnel',
    'demo-user',
    '{
      "widgets": [
        {"id": "w1", "type": "funnel_chart", "title": "Conversion Funnel", "metric": "conversion_funnel", "position": {"x": 0, "y": 0, "w": 6, "h": 6}},
        {"id": "w2", "type": "kpi_card", "title": "Overall Conversion", "metric": "conversion_rate", "position": {"x": 6, "y": 0, "w": 3, "h": 2}},
        {"id": "w3", "type": "kpi_card", "title": "Cart Abandonment", "metric": "cart_abandonment", "position": {"x": 9, "y": 0, "w": 3, "h": 2}},
        {"id": "w4", "type": "line_chart", "title": "Conversion Trend", "metric": "conversion_rate", "position": {"x": 6, "y": 2, "w": 6, "h": 4}}
      ],
      "filters": {
        "date_range": "last_30_days"
      }
    }',
    true,
    NOW(),
    NOW()
  ),
  (
    '123e4567-e89b-12d3-a456-426614174005',
    'Vendor Intelligence Dashboard',
    'Vendor performance, lead times, and quality metrics',
    'vendor',
    'demo-user',
    '{
      "widgets": [
        {"id": "w1", "type": "table", "title": "Vendor Leaderboard", "metric": "vendor_performance", "position": {"x": 0, "y": 0, "w": 12, "h": 4}},
        {"id": "w2", "type": "bar_chart", "title": "Revenue by Vendor", "metric": "vendor_revenue", "position": {"x": 0, "y": 4, "w": 6, "h": 4}},
        {"id": "w3", "type": "scatter_chart", "title": "Quality vs Lead Time", "metric": "vendor_quality", "position": {"x": 6, "y": 4, "w": 6, "h": 4}}
      ],
      "filters": {
        "date_range": "last_30_days"
      }
    }',
    true,
    NOW(),
    NOW()
  ),
  (
    '123e4567-e89b-12d3-a456-426614174006',
    'Revenue & Finance Dashboard',
    'Financial performance, margins, and profitability analysis',
    'financial',
    'demo-user',
    '{
      "widgets": [
        {"id": "w1", "type": "kpi_card", "title": "Total Revenue", "metric": "total_revenue", "position": {"x": 0, "y": 0, "w": 3, "h": 2}},
        {"id": "w2", "type": "kpi_card", "title": "Gross Margin", "metric": "gross_margin", "position": {"x": 3, "y": 0, "w": 3, "h": 2}},
        {"id": "w3", "type": "kpi_card", "title": "Payment Success", "metric": "payment_success_rate", "position": {"x": 6, "y": 0, "w": 3, "h": 2}},
        {"id": "w4", "type": "kpi_card", "title": "Refund Rate", "metric": "refund_rate", "position": {"x": 9, "y": 0, "w": 3, "h": 2}},
        {"id": "w5", "type": "line_chart", "title": "Revenue Trend", "metric": "total_revenue", "position": {"x": 0, "y": 2, "w": 6, "h": 4}},
        {"id": "w6", "type": "pie_chart", "title": "Revenue by Category", "metric": "revenue_by_category", "position": {"x": 6, "y": 2, "w": 6, "h": 4}}
      ],
      "filters": {
        "date_range": "last_90_days"
      }
    }',
    true,
    NOW(),
    NOW()
  );

-- Insert demo alerts
INSERT INTO kpi_alerts (id, created_by_user_id, metric_key, condition, threshold, notify_via, is_active, created_at, updated_at)
VALUES
  (
    '223e4567-e89b-12d3-a456-426614174001',
    'demo-user',
    'total_revenue',
    '<',
    10000,
    ARRAY['email', 'slack'],
    true,
    NOW(),
    NOW()
  ),
  (
    '223e4567-e89b-12d3-a456-426614174002',
    'demo-user',
    'conversion_rate',
    '<',
    3.0,
    ARRAY['email'],
    true,
    NOW(),
    NOW()
  ),
  (
    '223e4567-e89b-12d3-a456-426614174003',
    'demo-user',
    'cart_abandonment',
    '>',
    70,
    ARRAY['slack', 'in_app'],
    true,
    NOW(),
    NOW()
  );

-- Insert demo scheduled reports
INSERT INTO scheduled_reports (id, dashboard_id, created_by_user_id, frequency, delivery_emails, is_active, next_send_at, created_at, updated_at)
VALUES
  (
    '323e4567-e89b-12d3-a456-426614174001',
    '123e4567-e89b-12d3-a456-426614174001',
    'demo-user',
    'daily',
    ARRAY['executive@example.com'],
    true,
    NOW() + INTERVAL '1 day',
    NOW(),
    NOW()
  ),
  (
    '323e4567-e89b-12d3-a456-426614174002',
    '123e4567-e89b-12d3-a456-426614174002',
    'demo-user',
    'weekly',
    ARRAY['operations@example.com'],
    true,
    NOW() + INTERVAL '7 days',
    NOW(),
    NOW()
  ),
  (
    '323e4567-e89b-12d3-a456-426614174003',
    '123e4567-e89b-12d3-a456-426614174006',
    'demo-user',
    'monthly',
    ARRAY['finance@example.com', 'cfo@example.com'],
    true,
    NOW() + INTERVAL '30 days',
    NOW(),
    NOW()
  );

-- Insert demo user dashboard views (saved filters/layouts)
INSERT INTO user_dashboard_views (id, user_id, dashboard_id, saved_filters, is_default, created_at, updated_at)
VALUES
  (
    '423e4567-e89b-12d3-a456-426614174001',
    'demo-user',
    '123e4567-e89b-12d3-a456-426614174001',
    '{
      "date_range": "last_7_days",
      "category": "brake_systems"
    }',
    true,
    NOW(),
    NOW()
  );

-- Insert demo audit logs
INSERT INTO dashboard_audit_log (user_id, dashboard_id, action, action_details, accessed_at)
VALUES
  ('demo-user', '123e4567-e89b-12d3-a456-426614174001', 'view', NULL, NOW() - INTERVAL '1 hour'),
  ('demo-user', '123e4567-e89b-12d3-a456-426614174001', 'edit', '{"changed": "config"}', NOW() - INTERVAL '2 hours'),
  ('demo-user', '123e4567-e89b-12d3-a456-426614174002', 'view', NULL, NOW() - INTERVAL '3 hours'),
  ('demo-user', '123e4567-e89b-12d3-a456-426614174001', 'export', '{"format": "pdf"}', NOW() - INTERVAL '1 day'),
  ('demo-user', '123e4567-e89b-12d3-a456-426614174003', 'view', NULL, NOW() - INTERVAL '2 days');

-- Verification queries
SELECT 'Dashboards created:', COUNT(*) FROM dashboards;
SELECT 'Alerts created:', COUNT(*) FROM kpi_alerts;
SELECT 'Scheduled reports created:', COUNT(*) FROM scheduled_reports;
SELECT 'Audit logs created:', COUNT(*) FROM dashboard_audit_log;
