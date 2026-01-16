# Database Documentation

This document provides detailed information about the database schema, migrations, and best practices for the 2026 Parts Business Finder application.

## 🗄️ Database Overview

### Technology Stack

- **PostgreSQL 15+** - Primary database
- **Prisma ORM** - Type-safe database access
- **Connection Pooling** - Optimized database connections
- **Migrations** - Version-controlled schema changes

### Database Configuration

```env
# Development
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/pbf_dev?schema=public

# Production
DATABASE_URL=postgresql://user:password@host:5432/database?schema=public&sslmode=require
```

## 📊 Schema Overview

### Core Entities

The database schema consists of the following main entities:

```
┌─────────────┐
│   Users     │
├─────────────┤
│ id          │
│ email       │
│ passwordHash│
│ firstName   │
│ lastName    │
│ role        │
│ ...         │
└─────────────┘
       │
       │ belongsTo
       │
┌──────▼──────┐     ┌─────────────┐
│Organization  │────▶│  Businesses │
├─────────────┤     ├─────────────┤
│ id          │     │ id          │
│ name        │     │ name        │
│ tier        │     │ industry    │
│ status      │     │ location    │
│ ...         │     │ ...         │
└─────────────┘     └─────────────┘

┌─────────────┐     ┌─────────────┐
│    Parts    │     │   ApiKeys   │
├─────────────┤     ├─────────────┤
│ id          │     │ id          │
│ partNumber  │     │ name        │
│ name        │     │ key         │
│ category    │     │ ...         │
│ price       │     └─────────────┘
│ stock       │
│ ...         │
└─────────────┘

┌─────────────┐
│  AuditLogs  │
├─────────────┤
│ id          │
│ userId      │
│ action      │
│ resource    │
│ timestamp   │
│ ...         │
└─────────────┘
```

## 📋 Entity Reference

### Users Table

Stores user authentication and basic profile information.

```sql
CREATE TABLE users (
    id                String   @id @default(cuid())
    email             String   @unique
    passwordHash      String
    firstName         String?
    lastName          String?
    role              UserRole @default(USER)
    isActive          Boolean  @default(true)
    lastLoginAt       DateTime?
    emailVerifiedAt   DateTime?
    organizationId    String?
    createdAt         DateTime @default(now())
    updatedAt         DateTime @updatedAt

    organization      Organization? @relation(fields: [organizationId], references: [id], onDelete: SetNull)
    auditLogs         AuditLog[]

    @@index([email])
    @@index([organizationId])
    @@index([role])
);
```

**Fields:**
- `id` - Unique identifier (UUID)
- `email` - User email (unique, indexed)
- `passwordHash` - Bcrypt hashed password
- `firstName` - Optional first name
- `lastName` - Optional last name
- `role` - User role (ADMIN, USER, ORG_ADMIN, ORG_USER)
- `isActive` - Account status
- `lastLoginAt` - Last successful login timestamp
- `emailVerifiedAt` - Email verification timestamp
- `organizationId` - Reference to user's organization
- `createdAt` / `updatedAt` - Audit timestamps

### Organizations Table

Business organizations with tiered access levels.

```sql
CREATE TABLE organizations (
    id            String            @id @default(cuid())
    name          String
    tier          OrganizationTier  @default(FREE)
    status        OrganizationStatus @default(PENDING)
    description   String?
    website       String?
    
    -- Billing & Limits
    subscriptionId String?
    billingEmail   String?
    maxUsers       Int     @default(10)
    maxApiCalls    Int     @default(1000)
    maxStorage     BigInt  @default(1073741824) -- 1GB
    
    -- Relationships
    users          User[]
    apiKeys        ApiKey[]
    businesses     Business[]
    
    createdAt      DateTime @default(now())
    updatedAt      DateTime @updatedAt

    @@index([name])
    @@index([tier])
    @@index([status])
    @@index([subscriptionId])
);
```

**Enums:**
```typescript
enum OrganizationTier {
  FREE
  BASIC
  PREMIUM
  ENTERPRISE
}

enum OrganizationStatus {
  ACTIVE
  INACTIVE
  SUSPENDED
  PENDING
}
```

### Businesses Table

Directory of business contacts and locations.

```sql
CREATE TABLE businesses (
    id          String         @id @default(cuid())
    name        String
    industry    BusinessIndustry
    description String?
    
    -- Location
    address     String?
    city        String?
    state       String?
    country     String?
    postalCode  String?
    latitude    Decimal?       @db.Decimal(10, 8)
    longitude   Decimal?       @db.Decimal(11, 8)
    
    -- Contact Information
    phone       String?
    email       String?
    website     String?
    
    -- Business Status
    tier        BusinessTier   @default(STANDARD)
    isActive    Boolean        @default(true)
    isVerified  Boolean        @default(false)
    
    -- Relationships
    organizationId String?
    organization   Organization? @relation(fields: [organizationId], references: [id], onDelete: SetNull)
    
    -- Services & Specialties
    services       String[]
    certifications String[]
    
    createdAt   DateTime @default(now())
    updatedAt   DateTime @updatedAt

    @@index([name])
    @@index([industry])
    @@index([city])
    @@index([state])
    @@index([country])
    @@index([organizationId])
    @@index([tier])
    @@index([isActive])
    @@index([isVerified])
    @@index([latitude, longitude])
);
```

**Enums:**
```typescript
enum BusinessIndustry {
  AUTOMOTIVE
  AEROSPACE
  MANUFACTURING
  CONSTRUCTION
  ELECTRONICS
  ENERGY
  HEALTHCARE
  OTHER
}

enum BusinessTier {
  STANDARD
  PREMIUM
  ENTERPRISE
}
```

### Parts Table

Catalog of parts and components.

```sql
CREATE TABLE parts (
    id          String   @id @default(cuid())
    partNumber  String   @unique
    name        String
    description String?
    category    String
    
    -- Pricing & Inventory
    price       Decimal  @db.Decimal(10, 2)
    stock       Int      @default(0)
    minStock    Int      @default(0)
    
    -- Metadata
    manufacturer String?
    supplier     String?
    specifications Json?
    images      String[] -- URLs to part images
    tags        String[]
    
    -- SEO & Discovery
    searchText  String   @default("")
    isActive    Boolean  @default(true)
    
    createdAt   DateTime @default(now())
    updatedAt   DateTime @updatedAt

    @@index([partNumber])
    @@index([category])
    @@index([name])
    @@index([searchText])
    @@index([manufacturer])
    @@index([isActive])
);
```

### ApiKeys Table

API access management for organizations.

```sql
CREATE TABLE api_keys (
    id           String   @id @default(cuid())
    name         String
    key          String   @unique @db.VarChar(255)
    
    -- Organization relationship
    organizationId String
    organization   Organization @relation(fields: [organizationId], references: [id], onDelete: Cascade)
    
    -- Usage tracking
    lastUsedAt   DateTime?
    usageCount   Int      @default(0)
    rateLimit    Int      @default(1000) -- requests per hour
    
    -- Status
    isActive     Boolean  @default(true)
    expiresAt    DateTime?
    
    createdAt    DateTime @default(now())
    updatedAt    DateTime @updatedAt

    @@index([key])
    @@index([organizationId])
    @@index([isActive])
    @@index([expiresAt])
);
```

### AuditLogs Table

Activity tracking for compliance and security.

```sql
CREATE TABLE audit_logs (
    id        String      @id @default(cuid())
    userId    String?
    user      User?       @relation(fields: [userId], references: [id], onDelete: SetNull)
    
    action    AuditAction
    resource  String      -- e.g., "user", "business", "part"
    resourceId String?    -- ID of the affected resource
    
    -- Change tracking
    changes   Json?       -- Previous and new values
    metadata  Json?       -- Additional context (IP, user agent, etc.)
    
    timestamp DateTime    @default(now())

    @@index([userId])
    @@index([action])
    @@index([resource])
    @@index([resourceId])
    @@index([timestamp])
);
```

**Enums:**
```typescript
enum AuditAction {
  CREATE
  READ
  UPDATE
  DELETE
  LOGIN
  LOGOUT
  API_ACCESS
  ADMIN_ACTION
}
```

## 🔗 Relationships

### Foreign Key Constraints

```sql
-- Users to Organizations
users.organizationId → organizations.id (CASCADE on DELETE SET NULL)

-- Businesses to Organizations
businesses.organizationId → organizations.id (CASCADE on DELETE SET NULL)

-- ApiKeys to Organizations
api_keys.organizationId → organizations.id (CASCADE on DELETE)

-- AuditLogs to Users
audit_logs.userId → users.id (CASCADE on DELETE SET NULL)
```

### Cascade Rules

- **Users**: When an organization is deleted, users are detached (SET NULL)
- **Businesses**: When an organization is deleted, businesses are detached (SET NULL)
- **ApiKeys**: When an organization is deleted, API keys are deleted (CASCADE)
- **AuditLogs**: When a user is deleted, audit logs are kept (SET NULL)

## 📊 Indexes

### Performance Indexes

```sql
-- Users
CREATE INDEX CONCURRENTLY idx_users_email ON users(email);
CREATE INDEX CONCURRENTLY idx_users_organization ON users(organization_id);
CREATE INDEX CONCURRENTLY idx_users_role ON users(role);

-- Businesses
CREATE INDEX CONCURRENTLY idx_businesses_name ON businesses(name);
CREATE INDEX CONCURRENTLY idx_businesses_industry ON businesses(industry);
CREATE INDEX CONCURRENTLY idx_businesses_location ON businesses(city, state, country);
CREATE INDEX CONCURRENTLY idx_businesses_coordinates ON businesses(latitude, longitude);
CREATE INDEX CONCURRENTLY idx_businesses_active ON businesses(is_active) WHERE is_active = true;

-- Parts
CREATE INDEX CONCURRENTLY idx_parts_partnumber ON parts(part_number);
CREATE INDEX CONCURRENTLY idx_parts_category ON parts(category);
CREATE INDEX CONCURRENTLY idx_parts_search ON parts USING gin(to_tsvector('english', search_text));
CREATE INDEX CONCURRENTLY idx_parts_active ON parts(is_active) WHERE is_active = true;

-- Organizations
CREATE INDEX CONCURRENTLY idx_organizations_name ON organizations(name);
CREATE INDEX CONCURRENTLY idx_organizations_tier ON organizations(tier);

-- Audit Logs
CREATE INDEX CONCURRENTLY idx_audit_logs_timestamp ON audit_logs(timestamp DESC);
CREATE INDEX CONCURRENTLY idx_audit_logs_user ON audit_logs(user_id);
CREATE INDEX CONCURRENTLY idx_audit_logs_resource ON audit_logs(resource, resource_id);
```

### Partial Indexes

```sql
-- Only index active businesses
CREATE INDEX CONCURRENTLY idx_businesses_active_partial 
ON businesses(name, industry) 
WHERE is_active = true;

-- Only index verified businesses
CREATE INDEX CONCURRENTLY idx_businesses_verified_partial 
ON businesses(city, state) 
WHERE is_verified = true;
```

## 🔄 Migrations

### Migration Structure

```
packages/database/prisma/migrations/
├── 001_init/
│   ├── migration.sql
│   └── README.md
└── 002_add_search_index/
    ├── migration.sql
    └── README.md
```

### Creating Migrations

```bash
# Create a new migration
npx prisma migrate dev --name your_migration_name

# Create migration from schema changes
npx prisma migrate dev --create-only

# Generate SQL without applying
npx prisma migrate dev --create-only --skip-generate
```

### Migration Best Practices

1. **Always create migrations**, don't modify existing ones
2. **Test migrations** in development before applying to production
3. **Use transactions** for complex migrations
4. **Add comments** explaining migration purpose
5. **Use CONCURRENTLY** for index creation to avoid locks

### Example Migration

```sql
-- Migration: 002_add_full_text_search
-- Description: Add full-text search capabilities for parts and businesses

-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS unaccent;

-- Add full-text search columns
ALTER TABLE parts 
ADD COLUMN search_vector tsvector;

UPDATE parts SET 
search_vector = to_tsvector('english', 
    unaccent(coalesce(name, '') || ' ' || 
    coalesce(description, '') || ' ' || 
    coalesce(manufacturer, '') || ' ' || 
    coalesce(category, ''))
);

-- Create indexes
CREATE INDEX CONCURRENTLY idx_parts_search_vector 
ON parts USING gin(search_vector);

-- Create trigger to keep search vector updated
CREATE FUNCTION parts_search_vector_update() RETURNS trigger AS $$
begin
  new.search_vector := to_tsvector('english', 
    unaccent(coalesce(new.name, '') || ' ' || 
    coalesce(new.description, '') || ' ' || 
    coalesce(new.manufacturer, '') || ' ' || 
    coalesce(new.category, ''))
  );
  return new;
end
$$ LANGUAGE plpgsql;

CREATE TRIGGER parts_search_vector_trigger
  BEFORE INSERT OR UPDATE ON parts
  FOR EACH ROW
  EXECUTE FUNCTION parts_search_vector_update();
```

## 🔍 Queries

### Common Query Patterns

#### Pagination with Cursor

```typescript
// Get businesses with cursor-based pagination
const getBusinesses = async (cursor?: string, limit: number = 20) => {
  return prisma.business.findMany({
    take: limit,
    skip: cursor ? 1 : 0,
    cursor: cursor ? { id: cursor } : undefined,
    orderBy: { createdAt: 'desc' },
    include: {
      organization: {
        select: { name: true, tier: true }
      }
    }
  });
};
```

#### Full-text Search

```typescript
// Search parts with full-text search
const searchParts = async (query: string) => {
  return prisma.$queryRaw`
    SELECT * FROM parts 
    WHERE search_vector @@ plainto_tsquery('english', ${query})
    AND is_active = true
    ORDER BY ts_rank(search_vector, plainto_tsquery('english', ${query})) DESC
    LIMIT 20
  `;
};
```

#### Geospatial Query

```typescript
// Find businesses near coordinates
const findNearbyBusinesses = async (lat: number, lng: number, radiusKm: number = 50) => {
  return prisma.$queryRaw`
    SELECT *, 
      (6371 * acos(
        cos(radians(${lat})) * cos(radians(latitude)) * 
        cos(radians(longitude) - radians(${lng})) + 
        sin(radians(${lat})) * sin(radians(latitude))
      )) as distance
    FROM businesses
    WHERE latitude IS NOT NULL 
      AND longitude IS NOT NULL
      AND (6371 * acos(
        cos(radians(${lat})) * cos(radians(latitude)) * 
        cos(radians(longitude) - radians(${lng})) + 
        sin(radians(${lat})) * sin(radians(latitude))
      )) < ${radiusKm}
    ORDER BY distance
    LIMIT 20
  `;
};
```

### Optimized Queries

#### Batch Operations

```typescript
// Bulk insert with transaction
const createBusinesses = async (businessData: BusinessCreateInput[]) => {
  return prisma.$transaction(async (tx) => {
    const businesses = await Promise.all(
      businessData.map(data => tx.business.create({ data }))
    );
    return businesses;
  });
};
```

#### Aggregation Queries

```typescript
// Get organization statistics
const getOrganizationStats = async (organizationId: string) => {
  return prisma.organization.findUnique({
    where: { id: organizationId },
    include: {
      _count: {
        select: {
          users: true,
          businesses: true,
          apiKeys: {
            where: { isActive: true }
          }
        }
      }
    }
  });
};
```

## 🔧 Performance Optimization

### Connection Pooling

```typescript
// Prisma configuration with connection pooling
const prisma = new PrismaClient({
  datasources: {
    db: {
      url: process.env.DATABASE_URL,
    },
  },
  // Connection pool settings
  __internal: {
    engine: {
      connectionPool: {
        max: 20,  // Maximum connections
        min: 5,   // Minimum connections
        idle: 30000, // Idle timeout
        acquire: 60000, // Acquisition timeout
      }
    }
  }
});
```

### Query Optimization

1. **Use `select` to limit fields**:
   ```typescript
   const users = await prisma.user.findMany({
     select: { id: true, email: true, firstName: true }
   });
   ```

2. **Use `include` wisely**:
   ```typescript
   // Bad: N+1 query problem
   const businesses = await prisma.business.findMany();
   const organizations = await Promise.all(
     businesses.map(b => prisma.organization.findUnique({ where: { id: b.organizationId! } }))
   );
   
   // Good: Single query with include
   const businesses = await prisma.business.findMany({
     include: { organization: true }
   });
   ```

3. **Use indexes for filtering**:
   ```sql
   -- Always filter by indexed columns
   SELECT * FROM businesses WHERE industry = 'AUTOMOTIVE';
   
   -- Avoid this (not indexed)
   SELECT * FROM businesses WHERE LOWER(name) = LOWER('auto parts');
   ```

### Monitoring Queries

```typescript
// Enable query logging in development
const prisma = new PrismaClient({
  log: process.env.NODE_ENV === 'development' 
    ? ['query', 'error', 'warn'] 
    : ['error']
});

// Log slow queries
prisma.$on('query', (e) => {
  if (e.duration > 1000) {
    console.log('Slow query detected:', {
      query: e.query,
      duration: e.duration,
      params: e.params
    });
  }
});
```

## 🔒 Security Considerations

### Data Protection

1. **Password Hashing**: Always use bcrypt for passwords
2. **SQL Injection**: Prisma provides protection via parameterized queries
3. **Sensitive Data**: Use environment variables for connection strings
4. **Access Control**: Implement proper row-level security if needed

### Audit Logging

```typescript
// Example audit log creation
const auditLog = await prisma.auditLog.create({
  data: {
    userId: user.id,
    action: 'UPDATE',
    resource: 'business',
    resourceId: business.id,
    changes: {
      before: oldBusiness,
      after: newBusiness
    },
    metadata: {
      ip: request.ip,
      userAgent: request.get('User-Agent'),
      timestamp: new Date()
    }
  }
});
```

## 🧪 Testing

### Test Database

```typescript
// Setup test database
beforeAll(async () => {
  const testDatabaseUrl = 'postgresql://postgres:postgres@localhost:5432/pbf_test';
  await prisma.$executeRaw`DROP DATABASE IF EXISTS ${'pbf_test'}`;
  await prisma.$executeRaw`CREATE DATABASE ${'pbf_test'}`;
  // Connect to test database and run migrations
});

afterAll(async () => {
  await prisma.$disconnect();
});

beforeEach(async () => {
  // Clean database before each test
  await prisma.user.deleteMany({});
  await prisma.organization.deleteMany({});
});
```

### Database Fixtures

```typescript
// Create test data fixtures
export const createTestUser = async (overrides: Partial<User> = {}) => {
  return prisma.user.create({
    data: {
      email: 'test@example.com',
      passwordHash: await hash('password123', 12),
      role: 'USER',
      ...overrides
    }
  });
};

export const createTestOrganization = async (overrides: Partial<Organization> = {}) => {
  return prisma.organization.create({
    data: {
      name: 'Test Organization',
      tier: 'FREE',
      status: 'ACTIVE',
      ...overrides
    }
  });
};
```

## 🚀 Backup & Recovery

### Backup Strategy

```bash
# Daily backup script
#!/bin/bash
DATE=$(date +%Y%m%d_%H%M%S)
BACKUP_FILE="pbf_backup_$DATE.sql"

pg_dump $DATABASE_URL --verbose --format=custom --file="$BACKUP_FILE"

# Upload to S3
aws s3 cp "$BACKUP_FILE" s3://pbf-backups/database/

# Clean up old backups (keep 30 days)
find . -name "pbf_backup_*.sql" -mtime +30 -delete
```

### Point-in-Time Recovery

```bash
# Enable point-in-time recovery
# In postgresql.conf:
wal_level = replica
max_wal_senders = 3
wal_keep_segments = 64

# Create base backup
pg_basebackup -h localhost -U postgres -D /backup/base -Ft -z -P

# Recovery example
# Stop PostgreSQL, copy backup, create recovery.conf
restore_command = 'cp /archive/%f %p'
recovery_target_time = '2023-12-01 10:00:00'
```

## 📈 Monitoring

### Database Metrics

```sql
-- Monitor connection usage
SELECT count(*) as active_connections, state 
FROM pg_stat_activity 
GROUP BY state;

-- Monitor slow queries
SELECT query, mean_time, calls 
FROM pg_stat_statements 
ORDER BY mean_time DESC 
LIMIT 10;

-- Monitor index usage
SELECT schemaname, tablename, indexname, idx_scan, idx_tup_read, idx_tup_fetch
FROM pg_stat_user_indexes 
ORDER BY idx_scan DESC;
```

### Health Checks

```typescript
// Database health check
export async function checkDatabaseHealth(): Promise<boolean> {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return true;
  } catch (error) {
    console.error('Database health check failed:', error);
    return false;
  }
}
```

## 🔄 Best Practices

### Development

1. **Always use migrations** for schema changes
2. **Test migrations** in development first
3. **Use transactions** for complex operations
4. **Implement proper indexing** for performance
5. **Monitor query performance** regularly
6. **Use connection pooling** for scalability

### Data Integrity

1. **Use proper constraints** (NOT NULL, UNIQUE, CHECK)
2. **Implement audit logging** for sensitive operations
3. **Use soft deletes** where appropriate
4. **Validate data** at application level
5. **Use transactions** for data consistency

### Performance

1. **Index frequently queried columns**
2. **Use partial indexes** for selective queries
3. **Optimize N+1 queries** with proper includes
4. **Use cursor-based pagination** for large datasets
5. **Monitor and optimize slow queries**
6. **Consider read replicas** for read-heavy workloads

---

This database documentation provides the foundation for working with the 2026 Parts Business Finder database. For specific query examples and advanced patterns, refer to the API documentation and source code.