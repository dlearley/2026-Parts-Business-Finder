# Database Schema Documentation

## Overview

The Parts Finder User Profile & Preference System uses PostgreSQL as the primary database with the following schema design:

### Database Technologies

- **Primary Database**: PostgreSQL 12+
- **Analytics Database**: ClickHouse (for high-volume tracking)
- **Caching**: Redis 6+
- **ORM**: Sequelize with TypeScript

### Schema Design Principles

1. **Normalization**: Properly normalized tables with relationships
2. **Performance**: Indexes on frequently queried columns
3. **Scalability**: Designed for growth and high traffic
4. **Data Integrity**: Constraints and validations
5. **Extensibility**: Flexible for future requirements

## Core Tables

### user_profiles

**Description**: Core user information table

**Columns**:

| Column | Type | Description | Constraints |
|--------|------|-------------|-------------|
| id | UUID | Primary key | PK, Default: gen_random_uuid() |
| email | VARCHAR(255) | User email | Unique, Not Null |
| username | VARCHAR(100) | Username | Unique |
| phone | VARCHAR(20) | Phone number | |
| first_name | VARCHAR(100) | First name | Not Null |
| last_name | VARCHAR(100) | Last name | Not Null |
| account_type | VARCHAR(50) | Account type | Not Null, Values: 'individual', 'business', 'mechanic', 'fleet' |
| business_name | VARCHAR(255) | Business name | |
| business_category | VARCHAR(100) | Business category | |
| language | VARCHAR(10) | Preferred language | Default: 'en' |
| timezone | VARCHAR(50) | Timezone | |
| currency | VARCHAR(3) | Preferred currency | Default: 'USD' |
| verified | BOOLEAN | Verification status | Default: false |
| verified_at | TIMESTAMP | Verification timestamp | |
| created_at | TIMESTAMP | Creation timestamp | Default: CURRENT_TIMESTAMP |
| updated_at | TIMESTAMP | Last update timestamp | Default: CURRENT_TIMESTAMP |

**Indexes**:
- `idx_email` on `email`
- `idx_username` on `username`

**Relationships**:
- Has many: `user_addresses`
- Has many: `user_vehicles`
- Has many: `user_preferences`
- Has many: `saved_searches`
- Has many: `wishlists`
- Has many: `user_segments`

### user_addresses

**Description**: User address information

**Columns**:

| Column | Type | Description | Constraints |
|--------|------|-------------|-------------|
| id | UUID | Primary key | PK, Default: gen_random_uuid() |
| user_id | UUID | User reference | FK: user_profiles.id, Not Null |
| address_type | VARCHAR(50) | Address type | Not Null, Values: 'billing', 'shipping', 'primary' |
| street | VARCHAR(255) | Street address | Not Null |
| city | VARCHAR(100) | City | Not Null |
| state | VARCHAR(100) | State/Province | Not Null |
| zipcode | VARCHAR(20) | Postal code | Not Null |
| country | VARCHAR(100) | Country | Not Null |
| is_primary | BOOLEAN | Primary address flag | Default: false |
| created_at | TIMESTAMP | Creation timestamp | Default: CURRENT_TIMESTAMP |
| updated_at | TIMESTAMP | Last update timestamp | Default: CURRENT_TIMESTAMP |

**Indexes**:
- `idx_user_id` on `user_id`
- `idx_address_type` on `address_type`

**Relationships**:
- Belongs to: `user_profiles`

### user_vehicles

**Description**: User vehicle fleet information

**Columns**:

| Column | Type | Description | Constraints |
|--------|------|-------------|-------------|
| id | UUID | Primary key | PK, Default: gen_random_uuid() |
| user_id | UUID | User reference | FK: user_profiles.id, Not Null |
| name | VARCHAR(100) | Vehicle nickname | Not Null |
| year | INT | Vehicle year | Not Null |
| make | VARCHAR(100) | Vehicle make | Not Null |
| model | VARCHAR(100) | Vehicle model | Not Null |
| trim | VARCHAR(100) | Vehicle trim | |
| body_type | VARCHAR(50) | Body type | Values: 'sedan', 'truck', 'suv', 'van', etc. |
| engine_type | VARCHAR(50) | Engine type | Values: 'gas', 'diesel', 'hybrid', 'electric' |
| vin | VARCHAR(50) | Vehicle Identification Number | |
| license_plate | VARCHAR(20) | License plate | |
| color | VARCHAR(50) | Vehicle color | |
| mileage | INT | Current mileage | Not Null |
| is_primary | BOOLEAN | Primary vehicle flag | Default: false |
| added_at | TIMESTAMP | Addition timestamp | Default: CURRENT_TIMESTAMP |
| updated_at | TIMESTAMP | Last update timestamp | Default: CURRENT_TIMESTAMP |
| last_compatible_parts_sync | TIMESTAMP | Last sync timestamp | |
| compatible_parts_count | INT | Compatible parts count | Default: 0 |

**Indexes**:
- `idx_user_id` on `user_id`
- `idx_vin` on `vin`
- `idx_make_model` on `(make, model)`

**Relationships**:
- Belongs to: `user_profiles`

### user_preferences

**Description**: User preference settings

**Columns**:

| Column | Type | Description | Constraints |
|--------|------|-------------|-------------|
| id | UUID | Primary key | PK, Default: gen_random_uuid() |
| user_id | UUID | User reference | FK: user_profiles.id, Not Null, Unique |
| preferred_vendors | TEXT[] | Preferred vendor IDs | |
| preferred_categories | TEXT[] | Preferred categories | |
| preferred_brands | TEXT[] | Preferred brands | |
| preferred_price_min | DECIMAL | Minimum price preference | |
| preferred_price_max | DECIMAL | Maximum price preference | |
| oem_vs_aftermarket | VARCHAR(50) | OEM vs aftermarket preference | Values: 'oem_only', 'aftermarket_only', 'no_preference' |
| sort_by_default | VARCHAR(50) | Default sort preference | Default: 'relevance', Values: 'relevance', 'price_asc', 'price_desc', 'rating', 'new' |
| search_refinement_style | VARCHAR(50) | Search UI preference | Default: 'simple', Values: 'simple', 'advanced' |
| personalization_enabled | BOOLEAN | Personalization enabled | Default: true |
| personalization_level | VARCHAR(50) | Personalization level | Default: 'medium', Values: 'low', 'medium', 'high' |
| data_sharing_consent | BOOLEAN | Data sharing consent | Default: true |
| analytics_tracking | BOOLEAN | Analytics tracking consent | Default: true |
| marketing_emails | BOOLEAN | Marketing emails consent | Default: true |
| preferred_contact_method | VARCHAR(50) | Preferred contact method | Values: 'email', 'phone', 'sms' |
| communication_frequency | VARCHAR(50) | Communication frequency | Default: 'weekly', Values: 'daily', 'weekly', 'monthly', 'never' |
| created_at | TIMESTAMP | Creation timestamp | Default: CURRENT_TIMESTAMP |
| updated_at | TIMESTAMP | Last update timestamp | Default: CURRENT_TIMESTAMP |

**Relationships**:
- Belongs to: `user_profiles`

### saved_searches

**Description**: User saved search queries

**Columns**:

| Column | Type | Description | Constraints |
|--------|------|-------------|-------------|
| id | UUID | Primary key | PK, Default: gen_random_uuid() |
| user_id | UUID | User reference | FK: user_profiles.id, Not Null |
| name | VARCHAR(255) | Search name | Not Null |
| query | TEXT | Search query | Not Null |
| filters | JSONB | Search filters | |
| notify_on_new_results | BOOLEAN | Notification preference | Default: false |
| notify_on_price_drop | BOOLEAN | Price drop notification | Default: false |
| notification_email | VARCHAR(255) | Notification email | |
| result_count | INT | Last result count | Default: 0 |
| created_at | TIMESTAMP | Creation timestamp | Default: CURRENT_TIMESTAMP |
| last_executed | TIMESTAMP | Last execution timestamp | |

**Indexes**:
- `idx_user_id` on `user_id`
- `idx_created_at` on `created_at`

**Relationships**:
- Belongs to: `user_profiles`

### wishlists

**Description**: User wishlists

**Columns**:

| Column | Type | Description | Constraints |
|--------|------|-------------|-------------|
| id | UUID | Primary key | PK, Default: gen_random_uuid() |
| user_id | UUID | User reference | FK: user_profiles.id, Not Null |
| name | VARCHAR(255) | Wishlist name | Not Null |
| description | TEXT | Wishlist description | |
| is_public | BOOLEAN | Public visibility | Default: false |
| created_at | TIMESTAMP | Creation timestamp | Default: CURRENT_TIMESTAMP |
| updated_at | TIMESTAMP | Last update timestamp | Default: CURRENT_TIMESTAMP |

**Indexes**:
- `idx_user_id` on `user_id`
- `idx_is_public` on `is_public`

**Relationships**:
- Belongs to: `user_profiles`
- Has many: `wishlist_items`

### wishlist_items

**Description**: Items in wishlists

**Columns**:

| Column | Type | Description | Constraints |
|--------|------|-------------|-------------|
| id | UUID | Primary key | PK, Default: gen_random_uuid() |
| wishlist_id | UUID | Wishlist reference | FK: wishlists.id, Not Null |
| part_id | VARCHAR(255) | Part ID | Not Null |
| priority | VARCHAR(50) | Item priority | Values: 'high', 'medium', 'low' |
| notes | TEXT | Item notes | |
| target_price | DECIMAL | Target price | |
| quantity_needed | INT | Quantity needed | |
| added_at | TIMESTAMP | Addition timestamp | Default: CURRENT_TIMESTAMP |

**Indexes**:
- `idx_wishlist_id` on `wishlist_id`
- `idx_part_id` on `part_id`

**Relationships**:
- Belongs to: `wishlists`

### user_segments

**Description**: Calculated user segments (recalculated daily)

**Columns**:

| Column | Type | Description | Constraints |
|--------|------|-------------|-------------|
| id | UUID | Primary key | PK, Default: gen_random_uuid() |
| user_id | UUID | User reference | FK: user_profiles.id, Not Null |
| customer_type | VARCHAR(50) | Customer type | Values: 'individual', 'mechanic', 'fleet_operator', 'dealer' |
| purchase_frequency | VARCHAR(50) | Purchase frequency | Values: 'new', 'occasional', 'regular', 'frequent' |
| spend_level | VARCHAR(50) | Spend level | Values: 'low', 'medium', 'high', 'vip' |
| engagement_score | NUMERIC(5,2) | Engagement score | Range: 0-100 |
| lifetime_value_segment | VARCHAR(50) | LTV segment | Values: 'low', 'medium', 'high', 'vip' |
| churn_risk | VARCHAR(50) | Churn risk | Values: 'low', 'medium', 'high' |
| interested_categories | JSONB | Interested categories | Array of {category, score} |
| vehicle_preferences | JSONB | Vehicle preferences | Array of {make, frequency} |
| calculated_at | TIMESTAMP | Calculation timestamp | Default: CURRENT_TIMESTAMP |
| valid_until | TIMESTAMP | Valid until timestamp | |

**Indexes**:
- `idx_user_id` on `user_id`
- `idx_engagement_score` on `engagement_score`
- `idx_spend_level` on `spend_level`

**Relationships**:
- Belongs to: `user_profiles`

## ClickHouse Tables (Analytics)

### user_browse_history

**Description**: User browsing history (high-volume tracking)

**Columns**:

| Column | Type | Description | Constraints |
|--------|------|-------------|-------------|
| id | UUID | Primary key | PK |
| user_id | UUID | User reference | FK: user_profiles.id |
| part_id | String | Part ID | |
| view_duration_seconds | Int32 | View duration | |
| timestamp | DateTime | Event timestamp | |
| session_id | String | Session ID | |
| referrer | String | Referrer URL | |
| source | String | Traffic source | Values: 'search', 'browse', 'recommendation', 'email', 'ad' |
| action | String | User action | Values: 'viewed', 'added_to_cart', 'added_to_wishlist', 'purchased' |

**Engine**: MergeTree()
**Partition By**: toYYYYMM(timestamp)
**Order By**: (user_id, timestamp)

### user_purchase_history

**Description**: User purchase history

**Columns**:

| Column | Type | Description | Constraints |
|--------|------|-------------|-------------|
| id | UUID | Primary key | PK |
| user_id | UUID | User reference | FK: user_profiles.id |
| order_id | UUID | Order ID | |
| part_ids | Array(String) | Part IDs | |
| total_amount | Float64 | Order total | |
| order_date | DateTime | Order date | |
| vehicle_id | UUID | Vehicle ID | |
| status | String | Order status | Values: 'completed', 'cancelled', 'refunded' |
| delivery_date | DateTime | Delivery date | |
| vendor_id | UUID | Vendor ID | |
| rating | Int8 | Rating | Range: 1-5 |
| review | String | Review text | |

**Engine**: MergeTree()
**Partition By**: toYYYYMM(order_date)
**Order By**: (user_id, order_date)

## Database Relationships

```mermaid
graph TD
    user_profiles -->|has many| user_addresses
    user_profiles -->|has many| user_vehicles
    user_profiles -->|has one| user_preferences
    user_profiles -->|has many| saved_searches
    user_profiles -->|has many| wishlists
    user_profiles -->|has many| user_segments
    wishlists -->|has many| wishlist_items
```

## Indexing Strategy

### Performance Indexes

1. **Primary Keys**: UUID on all tables
2. **Foreign Keys**: Indexed for join performance
3. **Frequent Queries**: Indexes on commonly queried columns
4. **Composite Indexes**: For multi-column queries

### Index Types Used

- **B-tree**: Default for most columns
- **Hash**: For exact match queries
- **GIN**: For JSONB and array columns
- **BRIN**: For large, ordered data

## Data Types

### Common Data Types

| Type | Usage |
|------|-------|
| UUID | Primary keys and identifiers |
| VARCHAR(n) | Text fields with length limits |
| TEXT | Large text content |
| INT | Integer values |
| DECIMAL | Monetary values |
| BOOLEAN | True/False flags |
| TIMESTAMP | Date and time |
| JSONB | Structured data |
| TEXT[] | Arrays of text |

### Custom Types

```sql
CREATE TYPE account_type AS ENUM ('individual', 'business', 'mechanic', 'fleet');
CREATE TYPE vehicle_body_type AS ENUM ('sedan', 'truck', 'suv', 'van', 'coupe', 'hatchback');
CREATE TYPE engine_type AS ENUM ('gas', 'diesel', 'hybrid', 'electric');
```

## Constraints

### Common Constraints

1. **NOT NULL**: Required fields
2. **UNIQUE**: Unique values (emails, usernames)
3. **CHECK**: Value validation
4. **FOREIGN KEY**: Referential integrity
5. **DEFAULT**: Default values

### Example Constraints

```sql
-- Email format validation
ALTER TABLE user_profiles 
ADD CONSTRAINT email_format_check 
CHECK (email ~* '^[A-Za-z0-9._%-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,4}$');

-- Positive mileage
ALTER TABLE user_vehicles 
ADD CONSTRAINT positive_mileage_check 
CHECK (mileage >= 0);

-- Valid year range
ALTER TABLE user_vehicles 
ADD CONSTRAINT valid_year_check 
CHECK (year BETWEEN 1900 AND EXTRACT(YEAR FROM CURRENT_DATE) + 1);
```

## Database Functions

### Common Functions

1. **Current Timestamp**: `CURRENT_TIMESTAMP`
2. **UUID Generation**: `gen_random_uuid()`
3. **JSON Operations**: `jsonb_set`, `jsonb_extract_path`
4. **Array Operations**: `array_length`, `unnest`

### Custom Functions

```sql
-- Calculate user engagement score
CREATE OR REPLACE FUNCTION calculate_engagement_score(user_id UUID)
RETURNS NUMERIC(5,2) AS $$
DECLARE
  score NUMERIC(5,2);
  login_count INT;
  purchase_count INT;
  browse_duration INT;
BEGIN
  -- Calculate based on various factors
  SELECT COUNT(*) INTO login_count FROM user_sessions WHERE user_id = calculate_engagement_score.user_id;
  SELECT COUNT(*) INTO purchase_count FROM user_purchase_history WHERE user_id = calculate_engagement_score.user_id;
  SELECT SUM(view_duration_seconds) INTO browse_duration FROM user_browse_history WHERE user_id = calculate_engagement_score.user_id;
  
  -- Weighted score calculation
  score := (login_count * 0.2) + (purchase_count * 0.5) + (LEAST(browse_duration / 3600, 10) * 0.3);
  score := LEAST(GREATEST(score, 0), 100);
  
  RETURN score;
END;
$$ LANGUAGE plpgsql;
```

## Database Triggers

### Audit Triggers

```sql
-- Update timestamp trigger
CREATE OR REPLACE FUNCTION update_timestamp()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = CURRENT_TIMESTAMP;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_user_profile_timestamp
BEFORE UPDATE ON user_profiles
FOR EACH ROW
EXECUTE FUNCTION update_timestamp();
```

### Data Validation Triggers

```sql
-- Ensure only one primary address
CREATE OR REPLACE FUNCTION ensure_single_primary_address()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.is_primary = TRUE THEN
    UPDATE user_addresses 
    SET is_primary = FALSE
    WHERE user_id = NEW.user_id AND id != NEW.id;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER ensure_single_primary_address_trigger
BEFORE INSERT OR UPDATE ON user_addresses
FOR EACH ROW
EXECUTE FUNCTION ensure_single_primary_address();
```

## Database Views

### User Profile View

```sql
CREATE VIEW user_profile_view AS
SELECT 
  up.id,
  up.email,
  up.first_name,
  up.last_name,
  up.phone,
  up.account_type,
  up.business_name,
  up.language,
  up.timezone,
  up.currency,
  up.verified,
  up.created_at,
  up.updated_at,
  (
    SELECT json_agg(
      json_build_object(
        'id', ua.id,
        'address_type', ua.address_type,
        'street', ua.street,
        'city', ua.city,
        'state', ua.state,
        'zipcode', ua.zipcode,
        'country', ua.country,
        'is_primary', ua.is_primary
      )
    )
    FROM user_addresses ua
    WHERE ua.user_id = up.id
  ) AS addresses,
  (
    SELECT json_agg(
      json_build_object(
        'id', uv.id,
        'name', uv.name,
        'year', uv.year,
        'make', uv.make,
        'model', uv.model,
        'mileage', uv.mileage,
        'is_primary', uv.is_primary
      )
    )
    FROM user_vehicles uv
    WHERE uv.user_id = up.id
  ) AS vehicles
FROM user_profiles up;
```

### Vehicle Compatibility View

```sql
CREATE VIEW vehicle_compatibility_view AS
SELECT 
  uv.id AS vehicle_id,
  uv.user_id,
  uv.year,
  uv.make,
  uv.model,
  p.id AS part_id,
  p.name AS part_name,
  p.description AS part_description,
  p.price AS part_price,
  p.brand AS part_brand,
  p.category AS part_category,
  'compatible' AS compatibility_status
FROM user_vehicles uv
JOIN parts p ON 
  (uv.year BETWEEN p.year_start AND p.year_end) AND
  (uv.make = p.make) AND
  (uv.model = p.model) AND
  (p.engine_type = uv.engine_type OR p.engine_type = 'universal');
```

## Database Migration Strategy

### Migration Process

1. **Create Migration**: Generate migration file
2. **Test Migration**: Test in development environment
3. **Review Migration**: Code review
4. **Deploy Migration**: Apply to production
5. **Monitor Migration**: Verify success

### Migration File Structure

```javascript
// migrations/YYYYMMDDHHMMSS-create-user-profiles.js
module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.createTable('user_profiles', {
      id: {
        type: Sequelize.UUID,
        defaultValue: Sequelize.UUIDV4,
        primaryKey: true
      },
      email: {
        type: Sequelize.STRING(255),
        allowNull: false,
        unique: true
      },
      // ... other columns
      created_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP')
      },
      updated_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP')
      }
    });
  },
  
  down: async (queryInterface, Sequelize) => {
    await queryInterface.dropTable('user_profiles');
  }
};
```

### Running Migrations

```bash
# Run all pending migrations
npm run migrate

# Run specific migration
npm run migrate -- --name migration-name

# Rollback last migration
npm run migrate:undo

# Rollback all migrations
npm run migrate:undo:all
```

## Database Backup Strategy

### Backup Schedule

1. **Daily**: Full database backup
2. **Hourly**: Incremental backups
3. **Real-time**: Write-ahead logging (WAL)

### Backup Retention

- **Daily Backups**: 30 days
- **Weekly Backups**: 12 weeks
- **Monthly Backups**: 12 months
- **Yearly Backups**: 7 years

### Backup Verification

1. **Automated Testing**: Regular restore tests
2. **Integrity Checks**: Verify backup integrity
3. **Monitoring**: Backup success/failure alerts

## Database Monitoring

### Key Metrics

1. **Query Performance**: Slow query logs
2. **Connection Pool**: Active connections
3. **Lock Contention**: Lock wait times
4. **Disk Usage**: Storage capacity
5. **Replication Lag**: Replica synchronization

### Monitoring Tools

- **Prometheus**: Metrics collection
- **Grafana**: Visualization dashboards
- **pgBadger**: PostgreSQL log analysis
- **Datadog**: Comprehensive monitoring

## Database Optimization

### Query Optimization

1. **EXPLAIN ANALYZE**: Analyze query plans
2. **Index Usage**: Ensure proper index usage
3. **Query Rewriting**: Optimize complex queries
4. **Batch Operations**: Reduce round trips

### Performance Tuning

1. **Configuration**: Optimize postgres.conf
2. **Memory**: Shared buffers, work_mem
3. **Connection Pooling**: PgBouncer configuration
4. **Vacuum**: Regular maintenance

### Caching Strategies

1. **Application Cache**: Redis for frequent queries
2. **Database Cache**: PostgreSQL shared buffers
3. **Query Cache**: Prepared statements
4. **Materialized Views**: Pre-computed results

## Database Security

### Security Measures

1. **Authentication**: Strong passwords, role-based access
2. **Encryption**: SSL for connections, encryption at rest
3. **Audit Logging**: Track database access
4. **Row-Level Security**: Data access control
5. **Network Security**: Firewall rules, VPN access

### Compliance

1. **GDPR**: Data protection and privacy
2. **CCPA**: California consumer privacy
3. **HIPAA**: Healthcare data (if applicable)
4. **PCI DSS**: Payment data (if applicable)

## Database Scaling

### Vertical Scaling

1. **CPU**: Increase processing power
2. **Memory**: Add more RAM
3. **Storage**: Faster disks, more capacity
4. **Network**: Higher bandwidth

### Horizontal Scaling

1. **Read Replicas**: Scale read operations
2. **Sharding**: Distribute data across servers
3. **Connection Pooling**: Efficient connection management
4. **Load Balancing**: Distribute database traffic

### High Availability

1. **Replication**: Synchronous/asynchronous
2. **Failover**: Automatic failover mechanisms
3. **Health Checks**: Monitor database health
4. **Backup Servers**: Standby servers ready

## Database Maintenance

### Regular Tasks

1. **VACUUM**: Clean up dead rows
2. **ANALYZE**: Update statistics
3. **REINDEX**: Rebuild indexes
4. **Monitoring**: Check performance metrics

### Scheduled Tasks

1. **Daily**: Backups, statistics update
2. **Weekly**: Index maintenance, vacuum full
3. **Monthly**: Database health check, capacity planning

## Database Troubleshooting

### Common Issues

1. **Slow Queries**: Check EXPLAIN ANALYZE
2. **Connection Errors**: Verify network and credentials
3. **Lock Contention**: Identify blocking queries
4. **Disk Full**: Monitor storage usage
5. **Replication Lag**: Check network and load

### Troubleshooting Tools

1. **pgAdmin**: GUI management tool
2. **psql**: Command-line interface
3. **pg_stat_activity**: Current connections
4. **pg_locks**: Lock information
5. **log files**: Error and query logs

## Database Documentation

### ER Diagrams

```mermaid
erDiagram
    user_profiles ||--o{ user_addresses : "has"
    user_profiles ||--o{ user_vehicles : "has"
    user_profiles ||--o{ user_preferences : "has"
    user_profiles ||--o{ saved_searches : "has"
    user_profiles ||--o{ wishlists : "has"
    user_profiles ||--o{ user_segments : "has"
    wishlists ||--o{ wishlist_items : "has"
```

### Data Dictionary

A comprehensive data dictionary is maintained in the `/docs/data-dictionary.md` file with detailed information about each table, column, and relationship.

## Database Best Practices

### Schema Design

1. **Normalization**: Properly normalize data
2. **Naming Conventions**: Consistent naming
3. **Data Types**: Appropriate types for data
4. **Constraints**: Enforce data integrity

### Query Writing

1. **SELECT Specific Columns**: Avoid `SELECT *`
2. **Use Joins**: Instead of subqueries when possible
3. **Limit Results**: Use `LIMIT` for large result sets
4. **Batch Operations**: Reduce network round trips

### Indexing

1. **Selective Indexing**: Index only necessary columns
2. **Composite Indexes**: For multi-column queries
3. **Monitor Usage**: Remove unused indexes
4. **Avoid Over-Indexing**: Balance read/write performance

### Performance

1. **Analyze Queries**: Use EXPLAIN ANALYZE
2. **Optimize Joins**: Proper join strategies
3. **Use Caching**: For frequent queries
4. **Monitor Performance**: Regular performance checks

## Database Migration from Legacy Systems

### Migration Strategy

1. **Data Mapping**: Map legacy fields to new schema
2. **ETL Process**: Extract, transform, load
3. **Data Validation**: Verify data integrity
4. **Dual Write**: Write to both systems during transition
5. **Cutover**: Switch to new system

### Data Transformation

```sql
-- Example: Transform legacy user data
INSERT INTO user_profiles (
  id, email, first_name, last_name, account_type, created_at, updated_at
) 
SELECT 
  gen_random_uuid(),
  email,
  first_name,
  last_name,
  CASE 
    WHEN is_business = TRUE THEN 'business'
    WHEN is_mechanic = TRUE THEN 'mechanic'
    ELSE 'individual'
  END,
  created_date,
  updated_date
FROM legacy_users;
```

## Database Version Control

### Versioning Strategy

1. **Semantic Versioning**: Major.Minor.Patch
2. **Migration Files**: Timestamped files
3. **Change Log**: Document all changes
4. **Rollback Plan**: Ability to revert changes

### Version Tracking

```sql
CREATE TABLE schema_versions (
  version VARCHAR(50) PRIMARY KEY,
  applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  description TEXT
);
```

## Database Testing

### Test Types

1. **Unit Tests**: Individual query testing
2. **Integration Tests**: Multi-table operations
3. **Performance Tests**: Query performance
4. **Load Tests**: Database under load

### Test Data

1. **Realistic Data**: Representative datasets
2. **Edge Cases**: Boundary conditions
3. **Large Datasets**: Performance testing
4. **Concurrent Access**: Concurrency testing

## Database Documentation Maintenance

### Documentation Updates

1. **Schema Changes**: Update documentation with changes
2. **New Features**: Document new tables/columns
3. **Deprecations**: Mark deprecated features
4. **Version History**: Track documentation versions

### Documentation Tools

1. **SchemaSpy**: Generate ER diagrams
2. **pgDoc**: PostgreSQL documentation
3. **Markdown**: Human-readable documentation
4. **Swagger**: API documentation integration

## Database Future Considerations

### Potential Enhancements

1. **Multi-tenancy**: Support for multiple tenants
2. **GraphQL**: GraphQL API support
3. **Time-series Data**: Specialized time-series tables
4. **Geospatial Data**: Location-based features
5. **Machine Learning**: ML model integration

### Scaling Considerations

1. **Sharding Strategy**: Horizontal partitioning
2. **Read Replicas**: Scale read operations
3. **Caching Layer**: Enhanced caching
4. **Data Archiving**: Historical data management

## Database Support

### Getting Help

1. **Documentation**: Comprehensive guides
2. **Community**: PostgreSQL community
3. **Professional Support**: Enterprise support options
4. **Stack Overflow**: Tagged questions

### Resources

- **PostgreSQL Documentation**: https://www.postgresql.org/docs/
- **Sequelize Documentation**: https://sequelize.org/
- **ClickHouse Documentation**: https://clickhouse.com/docs/
- **Redis Documentation**: https://redis.io/docs/

## Database License

The database schema and related code are licensed under the MIT License. See the LICENSE file for details.