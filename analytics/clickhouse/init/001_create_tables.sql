CREATE DATABASE IF NOT EXISTS analytics;

CREATE TABLE IF NOT EXISTS analytics.events_raw (
    event_id UUID DEFAULT generateUUIDv4(),
    event_type String,
    user_id Nullable(String),
    session_id Nullable(String),
    data JSON,
    timestamp DateTime,
    date Date DEFAULT toDate(timestamp),
    year_month String DEFAULT formatDateTime(timestamp, '%Y-%m')
) ENGINE = MergeTree()
ORDER BY (date, timestamp, event_type)
PARTITION BY year_month
TTL timestamp + INTERVAL 2 YEAR;

CREATE TABLE IF NOT EXISTS analytics.fact_search_events (
    search_id UUID DEFAULT generateUUIDv4(),
    user_id String,
    session_id Nullable(String),
    search_query String,
    num_filters UInt16,
    num_results UInt32,
    execution_time_ms UInt32,
    search_timestamp DateTime,
    date Date DEFAULT toDate(search_timestamp)
) ENGINE = MergeTree()
ORDER BY (date, search_timestamp, user_id)
PARTITION BY toYYYYMM(search_timestamp);

CREATE TABLE IF NOT EXISTS analytics.fact_orders (
    order_id String,
    user_id String,
    vendor_id String,
    total_amount Decimal(10, 2),
    num_items UInt8,
    order_status String,
    created_at DateTime,
    completed_at Nullable(DateTime),
    date Date DEFAULT toDate(created_at)
) ENGINE = MergeTree()
ORDER BY (date, created_at, user_id)
PARTITION BY toYYYYMM(created_at);

CREATE TABLE IF NOT EXISTS analytics.dim_parts (
    part_id String,
    part_name String,
    category String,
    subcategory String,
    oem_number String,
    weight_kg Nullable(Float32),
    updated_at DateTime
) ENGINE = ReplacingMergeTree(updated_at)
ORDER BY (part_id);

CREATE TABLE IF NOT EXISTS analytics.dim_vendors (
    vendor_id String,
    vendor_name String,
    country String,
    avg_rating Float32 DEFAULT 0,
    total_reviews UInt32 DEFAULT 0,
    updated_at DateTime
) ENGINE = ReplacingMergeTree(updated_at)
ORDER BY (vendor_id);

CREATE MATERIALIZED VIEW IF NOT EXISTS analytics.search_trends_daily
ENGINE = SummingMergeTree
ORDER BY (date, search_query)
AS
SELECT
    toDate(search_timestamp) as date,
    search_query,
    count() as search_count,
    uniq(user_id) as unique_users,
    avg(num_results) as avg_results
FROM analytics.fact_search_events
GROUP BY date, search_query;

CREATE TABLE IF NOT EXISTS analytics.fact_conversion_funnel (
    user_id String,
    event_type String,
    event_sequence UInt8,
    event_timestamp DateTime,
    date Date DEFAULT toDate(event_timestamp)
) ENGINE = MergeTree()
ORDER BY (date, user_id, event_sequence)
PARTITION BY toYYYYMM(event_timestamp);
