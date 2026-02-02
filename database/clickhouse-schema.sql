-- Phase 16.2: Analytics Dashboard - ClickHouse Schema
-- Database: ClickHouse for analytics data

-- Materialized view for trending parts
CREATE MATERIALIZED VIEW IF NOT EXISTS trending_parts_mv
ENGINE = AggregatingMergeTree()
PARTITION BY toYYYYMMDD(event_date)
ORDER BY (event_date, part_id)
AS SELECT
    toDate(timestamp) as event_date,
    part_id,
    countState() as search_count,
    uniqState(user_id) as unique_users,
    sumState(CAST(event_type = 'order', 'UInt32')) as order_count,
    avgState(CAST(rating, 'Float32')) as avg_rating
FROM events
WHERE event_type IN ('search', 'view', 'order', 'rating')
GROUP BY event_date, part_id;

-- Materialized view for search trends
CREATE MATERIALIZED VIEW IF NOT EXISTS search_trends_mv
ENGINE = SummingMergeTree()
PARTITION BY toYYYYMM(event_date)
ORDER BY (event_date, search_query, category)
AS SELECT
    toDate(timestamp) as event_date,
    search_query,
    category,
    count() as search_count,
    uniq(user_id) as unique_users,
    sumIf(1, result_count = 0) as zero_result_count,
    sumIf(1, led_to_order) as conversion_count
FROM search_events
GROUP BY event_date, search_query, category;

-- Materialized view for conversion funnel
CREATE MATERIALIZED VIEW IF NOT EXISTS conversion_funnel_mv
ENGINE = SummingMergeTree()
PARTITION BY toYYYYMMDD(event_date)
ORDER BY (event_date, funnel_step)
AS SELECT
    toDate(timestamp) as event_date,
    funnel_step, -- 'search', 'browse', 'cart', 'order'
    count() as step_count,
    uniq(session_id) as unique_sessions,
    uniq(user_id) as unique_users
FROM funnel_events
GROUP BY event_date, funnel_step;

-- Materialized view for vendor performance
CREATE MATERIALIZED VIEW IF NOT EXISTS vendor_performance_mv
ENGINE = AggregatingMergeTree()
PARTITION BY toYYYYMMDD(event_date)
ORDER BY (event_date, vendor_id)
AS SELECT
    toDate(timestamp) as event_date,
    vendor_id,
    sumState(order_value) as total_revenue,
    countState() as order_count,
    avgState(rating) as avg_rating,
    avgState(delivery_time_hours) as avg_delivery_time,
    sumState(CAST(defect_reported, 'UInt32')) as defect_count,
    avgState(CAST(in_stock, 'Float32')) as availability_rate
FROM vendor_events
GROUP BY event_date, vendor_id;

-- Materialized view for daily metrics summary
CREATE MATERIALIZED VIEW IF NOT EXISTS daily_metrics_mv
ENGINE = SummingMergeTree()
PARTITION BY toYYYYMM(event_date)
ORDER BY event_date
AS SELECT
    toDate(timestamp) as event_date,
    sum(order_value) as total_revenue,
    count(DISTINCT order_id) as total_orders,
    count(DISTINCT user_id) as active_users,
    count(DISTINCT CASE WHEN is_new_user THEN user_id END) as new_users,
    avg(order_value) as avg_order_value
FROM orders
GROUP BY event_date;

-- Table for pre-calculated hourly metrics (for faster dashboard loads)
CREATE TABLE IF NOT EXISTS hourly_metrics (
    metric_hour DateTime,
    metric_key String,
    metric_value Float64,
    dimensions Map(String, String)
) ENGINE = MergeTree()
PARTITION BY toYYYYMMDD(metric_hour)
ORDER BY (metric_key, metric_hour);

-- Table for dashboard query cache metadata
CREATE TABLE IF NOT EXISTS dashboard_query_cache (
    cache_key String,
    query_hash String,
    result_data String, -- JSON
    created_at DateTime DEFAULT now(),
    expires_at DateTime,
    hit_count UInt32 DEFAULT 0
) ENGINE = MergeTree()
ORDER BY cache_key
TTL expires_at;

-- Indexes for faster queries
ALTER TABLE events ADD INDEX idx_event_type event_type TYPE set(10) GRANULARITY 4;
ALTER TABLE events ADD INDEX idx_part_id part_id TYPE set(1000) GRANULARITY 4;
ALTER TABLE events ADD INDEX idx_user_id user_id TYPE bloom_filter() GRANULARITY 4;
