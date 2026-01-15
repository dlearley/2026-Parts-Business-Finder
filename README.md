# 2026 Parts Business Finder - Full-Text Search Infrastructure

Comprehensive full-text search implementation with Elasticsearch, Change Data Capture (CDC), and advanced ranking algorithms for the 2026 Parts Business Finder platform.

## Features

### Search Engine
- **Elasticsearch 8.0+** with security features
- **Multi-index strategy** for parts, businesses, dealers, documents, and articles
- **Custom analyzers** with English stemming and stopword removal
- **Auto-refresh intervals** balanced for performance (30-60s)
- **Replica shards** for fault tolerance

### Indexing Strategy
- **Real-time indexing** with <100ms latency
- **Change Data Capture (CDC)** from PostgreSQL to Elasticsearch
- **Queue-based indexing** using Bull/Redis for high-volume updates
- **Batch indexing** for bulk operations
- **Automatic retry** with exponential backoff

### Advanced Search Capabilities
- **Multiple query types**:
  - Simple keyword search with auto-complete
  - Phrase search (exact matching)
  - Boolean search (AND, OR, NOT)
  - Wildcard search (part*, *bearing)
  - Fuzzy search with typo tolerance
  - Range queries (price, stock, dates)
  - Geographic search (within X miles)
- **Multi-faceted navigation** (category, location, price, rating, availability)
- **Custom BM25 ranking** with field-specific boosting
- **Result highlighting** for matched terms

### Performance Optimization
- **Query result caching** with Redis (5-10 min TTL)
- **Auto-complete suggestion caching**
- **Facet result caching**
- **Connection pooling** (10-100 connections)
- **Query timeout enforcement** (5 second limit)
- **Slow query logging** (>1 second)

### Search Analytics
- **Track all searches** (keyword, filters, results count)
- **Record user clicks** (rank improvement signal)
- **Monitor zero-result searches**
- **Trending searches** by category/location
- **Query performance metrics**

### Security & Privacy
- **Row-level security** (authorized results only)
- **Filter queries** to exclude private content
- **Query injection prevention** (sanitized inputs)
- **GDPR compliance** (right to be forgotten)
- **Audit logging** with PII protection

## Architecture

```
┌─────────────┐      ┌──────────────┐      ┌────────────────┐
│   Client    │──────│   Express    │──────│ Search Service │
└─────────────┘      └──────────────┘      └────────────────┘
                                                     │
                                          ┌──────────┴──────────┐
                                          │                     │
                                   ┌──────▼──────┐     ┌──────▼──────┐
                                   │   Redis     │     │Elasticsearch│
                                   │   Cache     │     │   Cluster   │
                                   └─────────────┘     └──────┬───────┘
                                                            │
                                          ┌─────────────────┴─────────────────┐
                                          │                                   │
                                   ┌──────▼────────┐                ┌───────▼───────┐
                                   │   PostgreSQL   │                │  Bull Queue   │
                                   │   Database     │                │  (Indexing)   │
                                   └───────────────┘                └───────────────┘
                                          │                                   │
                                          │              CDC (Logical Replication)
                                          └───────────────────────────────────┘
```

## Installation

```bash
# Install dependencies
npm install

# Copy environment file
cp .env.example .env

# Configure your environment variables
nano .env
```

## Configuration

Key environment variables (see `.env.example`):

```bash
# Elasticsearch
ELASTICSEARCH_NODE=http://localhost:9200
ELASTICSEARCH_USERNAME=elastic
ELASTICSEARCH_PASSWORD=changeme

# PostgreSQL (for CDC)
POSTGRES_HOST=localhost
POSTGRES_PORT=5432
POSTGRES_DATABASE=parts_business_finder
POSTGRES_USER=postgres
POSTGRES_PASSWORD=changeme

# Redis (for caching)
REDIS_HOST=localhost
REDIS_PORT=6379

# Search Configuration
SEARCH_DEFAULT_LIMIT=20
SEARCH_TIMEOUT=5000
```

## Running the Service

```bash
# Development mode
npm run dev

# Production mode
npm run build
npm start

# Run health check
npm run search:health

# Initialize indexes
npm run migrate:indices
```

## API Endpoints

### Search Endpoints

#### Search
```http
GET /api/v1/search?q=engine&category=parts&price_min=100&price_max=500
```

Parameters:
- `q`: Search query (required)
- `type`: Search type (all/parts/businesses/dealers/documents/articles)
- `category`: Filter by category
- `price_min`, `price_max`: Price range
- `rating_min`: Minimum rating
- `sort`: Sort field (relevance/date/price/rating)
- `limit`: Results per page (default 20, max 100)
- `offset`: Pagination offset

#### Auto-Complete Suggestions
```http
GET /api/v1/search/suggestions?q=eng&limit=10
```

#### Facets
```http
GET /api/v1/search/facets?q=engine&type=parts&facet=category
```

#### Trending Searches
```http
GET /api/v1/search/trending?type=parts&timerange=last_day
```

#### More Like This
```http
GET /api/v1/search/similar/:id?type=parts
```

#### Geographic Search
```http
GET /api/v1/search/geo?lat=40.7128&lon=-74.0060&distance=50mi
```

### Admin Endpoints

#### Analytics
```http
GET /api/v1/admin/analytics?timerange=day
```

#### Slow Queries
```http
GET /api/v1/admin/slow-queries?threshold=1000&limit=20
```

#### Zero-Result Queries
```http
GET /api/v1/admin/zero-results?limit=10
```

#### Cache Management
```http
GET /api/v1/admin/cache/stats
POST /api/v1/admin/cache/clear
```

#### Index Management
```http
GET /api/v1/admin/index/health
POST /api/v1/admin/index/reindex/:index
```

## Index Schema

### Parts Index
```json
{
  "id": "keyword",
  "part_number": "keyword",
  "name": "text (boost: 2.0)",
  "description": "text",
  "category": "keyword",
  "specifications": "nested",
  "price": "float",
  "stock_level": "integer",
  "rating": "float",
  "manufacturer": "keyword",
  "location": "geo_point",
  "suggest": "completion"
}
```

### Businesses Index
```json
{
  "id": "keyword",
  "name": "text (boost: 2.0)",
  "description": "text",
  "industry": "keyword",
  "location": "geo_point",
  "rating": "float",
  "certified": "boolean",
  "tags": "keyword"
}
```

## Query Examples

### Simple Search
```bash
curl "http://localhost:3000/api/v1/search?q=engine+filter"
```

### Advanced Filters
```bash
curl "http://localhost:3000/api/v1/search?q=engine&category=engine&price_min=100&price_max=500&rating_min=4.5"
```

### Boolean Search
```bash
curl "http://localhost:3000/api/v1/search?q=engine+AND+filter"
```

### Fuzzy Search
```bash
curl "http://localhost:3000/api/v1/search?q=engin~"
```

### Geographic Search
```bash
curl "http://localhost:3000/api/v1/search/geo?q=parts&lat=40.7128&lon=-74.0060&distance=50mi"
```

## Development

### Type Checking
```bash
npm run typecheck
```

### Linting
```bash
npm run lint
npm run lint:fix
```

### Formatting
```bash
npm run format
```

### Testing
```bash
npm test
npm run test:watch
npm run test:coverage
```

## Monitoring

### Health Check
```bash
curl http://localhost:3000/health
```

### Index Health
```bash
curl http://localhost:3000/api/v1/admin/index/health
```

### Cache Statistics
```bash
curl http://localhost:3000/api/v1/admin/cache/stats
```

## Performance Metrics

Target metrics:
- **<200ms p95** search latency (including cache misses)
- **<100ms p95** autocomplete latency
- **70%+ cache hit rate**
- **99.9% search availability**
- **<1% query error rate**

## Troubleshooting

### Elasticsearch Connection Issues
```bash
# Check Elasticsearch is running
curl http://localhost:9200

# Check cluster health
curl http://localhost:9200/_cluster/health
```

### Index Not Found
```bash
# Re-initialize indexes
npm run migrate:indices
```

### Cache Issues
```bash
# Clear cache
curl -X POST http://localhost:3000/api/v1/admin/cache/clear
```

### CDC Not Working
```bash
# Check PostgreSQL replication slot
psql -U postgres -d parts_business_finder -c "SELECT * FROM pg_replication_slots;"
```

## License

MIT
