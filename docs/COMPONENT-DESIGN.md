# Component Design Details - 2026 Parts Business Finder

## API Service Architecture

### Overview
The API layer is built on Node.js with TypeScript and Fastify, designed for high performance, type safety, and maintainability. Each microservice follows hexagonal architecture principles with clear separation of concerns.

### Service Structure

```
api-service/
├── src/
│   ├── application/           # Use cases and business logic
│   │   ├── create-lead.use-case.ts
│   │   ├── update-deal.use-case.ts
│   │   └── search-parts.use-case.ts
│   ├── domain/               # Domain entities and business rules
│   │   ├── entities/
│   │   │   ├── lead.entity.ts
│   │   │   └── deal.entity.ts
│   │   ├── value-objects/
│   │   │   ├── money.vo.ts
│   │   │   └── email.vo.ts
│   │   └── repositories/
│   │       └── lead.repository.interface.ts
│   ├── infrastructure/       # External concerns
│   │   ├── database/
│   │   │   ├── repositories/
│   │   │   │   └── lead.repository.ts
│   │   │   └── migrations/
│   │   ├── cache/
│   │   │   └── redis-client.ts
│   │   ├── search/
│   │   │   └── elasticsearch-client.ts
│   │   ├── messaging/
│   │   │   └── event-publisher.ts
│   │   └── external/
│   │       ├── crm-client.ts
│   │       └── stripe-client.ts
│   ├── interfaces/           # Controllers and request handlers
│   │   ├── http/
│   │   │   ├── controllers/
│   │   │   │   └── lead.controller.ts
│   │   │   ├── middleware/
│   │   │   │   └── auth.middleware.ts
│   │   │   └── routes/
│   │   │       └── lead.routes.ts
│   │   └── webhooks/
│   └── shared/
│       ├── errors/
│       │   └── app-error.ts
│       ├── logger/
│       │   └── logger.ts
│       └── config/
│           └── config.ts
├── tests/
│   ├── unit/
│   ├── integration/
│   └── e2e/
├── Dockerfile
├── package.json
└── tsconfig.json
```

### API Service Components

#### 1. Leads Service
**Purpose**: Lead management, validation, scoring, and routing

**Key Components**:
- **LeadsController**: Handles HTTP requests for lead operations
- **LeadsService**: Core business logic for lead processing
- **LeadsRepository**: Data access layer for leads
- **LeadScoringService**: AI/ML-based lead scoring
- **LeadValidationService**: Multi-layer validation (email, phone, business logic)
- **LeadRouter**: Routes leads to appropriate dealers/sales reps

**API Endpoints**:
```typescript
// POST /api/v1/leads - Create new lead
{
  "firstName": "John",
  "lastName": "Doe",
  "email": "john@example.com",
  "phone": "555-0123",
  "company": "Auto Shop Inc",
  "partNumber": "ABC123",
  "quantity": 5,
  "notes": "Looking for bulk pricing"
}

// GET /api/v1/leads/:id - Get lead by ID
// GET /api/v1/leads - List leads with pagination
// PUT /api/v1/leads/:id - Update lead
// DELETE /api/v1/leads/:id - Delete lead (soft delete)
```

**Database Schema**:
```sql
CREATE TABLE leads (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    external_id VARCHAR(255) UNIQUE,
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100) NOT NULL,
    email VARCHAR(255) NOT NULL,
    phone VARCHAR(20),
    company VARCHAR(255),
    part_number VARCHAR(100),
    quantity INTEGER,
    notes TEXT,
    status VARCHAR(50) DEFAULT 'new',
    score DECIMAL(3,2),
    assigned_to UUID,
    source VARCHAR(100),
    metadata JSONB,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    deleted_at TIMESTAMP,
    
    CONSTRAINT valid_email CHECK (email ~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}$'),
    CONSTRAINT valid_status CHECK (status IN ('new', 'contacted', 'qualified', 'converted', 'lost', 'junk'))
);

CREATE INDEX idx_leads_email ON leads(email);
CREATE INDEX idx_leads_status ON leads(status);
CREATE INDEX idx_leads_created_at ON leads(created_at DESC);
CREATE INDEX idx_leads_score ON leads(score DESC) WHERE status = 'new';
CREATE INDEX idx_leads_assigned_to ON leads(assigned_to) WHERE assigned_to IS NOT NULL;
```

**Performance Characteristics**:
- Target: < 100ms response time for single lead operations
- Supports 1000+ concurrent lead submissions
- Event-driven processing for lead scoring
- Async email notifications

---

#### 2. Deals Service
**Purpose**: Deal lifecycle management, from quote to close

**Key Components**:
- **DealsController**: HTTP endpoints for deal operations
- **DealsService**: Core deal business logic
- **DealsRepository**: Data persistence layer
- **QuoteGenerator**: Automated quote generation
- **DealCalculator**: Price calculations and discounting
- **ApprovalWorkflow**: Multi-level approval processes

**API Endpoints**:
```typescript
// POST /api/v1/deals - Create deal from lead
{
  "leadId": "uuid",
  "dealerId": "uuid",
  "items": [
    {
      "partNumber": "ABC123",
      "quantity": 5,
      "unitPrice": 150.00
    }
  ],
  "discountPercent": 10,
  "notes": "Special pricing for bulk order"
}

// GET /api/v1/deals/:id - Get deal details
// GET /api/v1/deals - List deals
// PUT /api/v1/deals/:id/status - Update deal status
// POST /api/v1/deals/:id/approve - Approve deal
```

**Database Schema**:
```sql
CREATE TABLE deals (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    lead_id UUID REFERENCES leads(id),
    dealer_id UUID REFERENCES dealers(id),
    deal_number VARCHAR(50) UNIQUE NOT NULL,
    status VARCHAR(50) DEFAULT 'draft',
    subtotal DECIMAL(12,2),
    discount_amount DECIMAL(12,2),
    tax_amount DECIMAL(12,2),
    total_amount DECIMAL(12,2),
    currency VARCHAR(3) DEFAULT 'USD',
    probability DECIMAL(3,2),
    expected_close_date DATE,
    actual_close_date DATE,
    owner_id UUID,
    approval_status VARCHAR(50) DEFAULT 'pending',
    approval_notes TEXT,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    
    CONSTRAINT valid_deal_status CHECK (status IN ('draft', 'quote_sent', 'negotiation', 'approved', 'closed_won', 'closed_lost')),
    CONSTRAINT valid_approval_status CHECK (status IN ('pending', 'approved', 'rejected', 'escalated'))
);

CREATE TABLE deal_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    deal_id UUID REFERENCES deals(id) ON DELETE CASCADE,
    part_number VARCHAR(100) NOT NULL,
    quantity INTEGER NOT NULL DEFAULT 1,
    unit_price DECIMAL(12,2) NOT NULL,
    total_price DECIMAL(12,2) GENERATED ALWAYS AS (quantity * unit_price) STORED,
    notes TEXT,
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_deals_status ON deals(status);
CREATE INDEX idx_deals_dealer ON deals(dealer_id);
CREATE INDEX idx_deals_created ON deals(created_at DESC);
CREATE INDEX idx_deals_expected_close ON deals(expected_close_date) WHERE status NOT IN ('closed_won', 'closed_lost');
```

---

#### 3. Users Service
**Purpose**: User management, authentication, and authorization

**Key Components**:
- **UsersController**: User management endpoints
- **AuthController**: Authentication and authorization
- **UsersService**: User business logic
- **AuthService**: JWT token generation/validation
- **PasswordService**: Password hashing and verification
- **RoleService**: RBAC management
- **SessionService**: Session management

**API Endpoints**:
```typescript
// POST /api/v1/auth/register - User registration
// POST /api/v1/auth/login - User login
// POST /api/v1/auth/refresh - Refresh token
// POST /api/v1/auth/logout - Logout
// GET /api/v1/users/me - Get current user
// PUT /api/v1/users/me - Update profile
// POST /api/v1/users/:id/2fa/setup - Setup 2FA
```

**Database Schema**:
```sql
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100) NOT NULL,
    phone VARCHAR(20),
    avatar_url VARCHAR(500),
    is_active BOOLEAN DEFAULT true,
    email_verified BOOLEAN DEFAULT false,
    phone_verified BOOLEAN DEFAULT false,
    two_factor_enabled BOOLEAN DEFAULT false,
    two_factor_secret VARCHAR(32),
    last_login_at TIMESTAMP,
    login_attempts INTEGER DEFAULT 0,
    locked_until TIMESTAMP,
    metadata JSONB,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    
    CONSTRAINT valid_email CHECK (email ~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}$')
);

CREATE TABLE roles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(50) UNIQUE NOT NULL,
    description TEXT,
    permissions JSONB,
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE user_roles (
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    role_id UUID REFERENCES roles(id) ON DELETE CASCADE,
    created_at TIMESTAMP DEFAULT NOW(),
    PRIMARY KEY (user_id, role_id)
);

CREATE TABLE sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    token_hash VARCHAR(255) NOT NULL,
    ip_address INET,
    user_agent TEXT,
    expires_at TIMESTAMP NOT NULL,
    created_at TIMESTAMP DEFAULT NOW(),
    
    UNIQUE(token_hash)
);

CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_active ON users(is_active) WHERE is_active = true;
CREATE INDEX idx_sessions_user ON sessions(user_id);
CREATE INDEX idx_sessions_expires ON sessions(expires_at) WHERE expires_at > NOW();
```

---

#### 4. Products Service
**Purpose**: Automotive parts catalog and inventory management

**Key Components**:
- **ProductsController**: Product catalog endpoints
- **ProductsService**: Core product logic
- **ProductsRepository**: Product data access
- **InventoryService**: Real-time inventory tracking
- **PricingService**: Dynamic pricing engine
- **SearchService**: Product search functionality

**API Endpoints**:
```typescript
// GET /api/v1/products?search=brake+pad - Search products
// GET /api/v1/products/:id - Get product details
// GET /api/v1/products/:id/inventory - Get inventory
// POST /api/v1/products/:id/stock - Update inventory
// GET /api/v1/products/categories - Get categories
```

**Database Schema**:
```sql
CREATE TABLE products (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    part_number VARCHAR(100) UNIQUE NOT NULL,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    manufacturer VARCHAR(100),
    category_id UUID,
    subcategory_id UUID,
    cost DECIMAL(12,2),
    list_price DECIMAL(12,2),
    sale_price DECIMAL(12,2),
    currency VARCHAR(3) DEFAULT 'USD',
    weight DECIMAL(8,2),
    dimensions JSONB,
    images JSONB,
    attributes JSONB,
    is_active BOOLEAN DEFAULT true,
    is_featured BOOLEAN DEFAULT false,
    minimum_stock INTEGER DEFAULT 0,
    maximum_stock INTEGER,
    reorder_quantity INTEGER,
    lead_time_days INTEGER,
    compatibility JSONB,
    warranty_months INTEGER,
    upc VARCHAR(50),
    sku VARCHAR(100),
    meta_data JSONB,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    
    CONSTRAINT valid_part_number CHECK (part_number ~ '^[A-Z0-9-]+$')
);

CREATE TABLE inventory (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    product_id UUID REFERENCES products(id),
    warehouse_id UUID,
    quantity_available INTEGER NOT NULL DEFAULT 0,
    quantity_reserved INTEGER NOT NULL DEFAULT 0,
    quantity_on_order INTEGER NOT NULL DEFAULT 0,
    quantity_committed INTEGER NOT NULL DEFAULT 0,
    last_counted_at TIMESTAMP,
    reorder_point INTEGER,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    
    UNIQUE(product_id, warehouse_id)
);

CREATE TABLE categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(100) NOT NULL,
    slug VARCHAR(100) UNIQUE NOT NULL,
    description TEXT,
    parent_id UUID REFERENCES categories(id),
    image_url VARCHAR(500),
    meta_data JSONB,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_products_part_number ON products(part_number);
CREATE INDEX idx_products_name ON products(name);
CREATE INDEX idx_products_category ON products(category_id);
CREATE INDEX idx_products_manufacturer ON products(manufacturer);
CREATE INDEX idx_products_active ON products(is_active) WHERE is_active = true;
CREATE INDEX idx_products_search ON products USING GIN(to_tsvector('english', name || ' ' || description));
```

---

## Data Service Architecture

### PostgreSQL Architecture

#### Database Design Principles
- **Normalized Core**: Core entities in 3NF for data integrity
- **Denormalized Analytics**: Materialized views for reporting
- **CQRS Pattern**: Separate read and write models
- **Event Sourcing**: Audit trail for critical entities

#### Connection Management
```typescript
// database-pool.factory.ts
export class DatabasePoolFactory {
  private static masterPool: Pool;
  private static readPool: Pool;
  
  static getMasterPool(): Pool {
    if (!this.masterPool) {
      this.masterPool = new Pool({
        host: process.env.DB_HOST_MASTER,
        database: process.env.DB_NAME,
        user: process.env.DB_USER,
        password: process.env.DB_PASSWORD,
        max: 20,
        min: 5,
        idleTimeoutMillis: 30000,
        connectionTimeoutMillis: 5000,
        maxUses: 7500, // Recycle connections after 7500 uses
      });
    }
    return this.masterPool;
  }
  
  static getReadPool(): Pool {
    // Similar configuration for read replicas
  }
}
```

#### Query Optimization
- **Index Strategy**: Covering indexes for common queries
- **Partitioning**: Time-based partitioning for large tables
- **Materialized Views**: Pre-computed complex aggregations
- **Connection Pooling**: PgBouncer for connection management

### Elasticsearch Architecture

#### Index Strategy
```json
{
  "leads-index": {
    "aliases": ["leads-read", "leads-write"],
    "mappings": {
      "properties": {
        "id": {"type": "keyword"},
        "email": {"type": "keyword", "copy_to": "search_text"},
        "company": {"type": "text", "analyzer": "standard", "copy_to": "search_text"},
        "partNumber": {"type": "keyword"},
        "status": {"type": "keyword"},
        "score": {"type": "float"},
        "createdAt": {"type": "date"},
        "search_text": {"type": "text", "analyzer": "standard"}
      }
    },
    "settings": {
      "number_of_shards": 3,
      "number_of_replicas": 2,
      "refresh_interval": "5s",
      "analysis": {
        "analyzer": {
          "autocomplete": {
            "type": "custom",
            "tokenizer": "standard",
            "filter": ["lowercase", "autocomplete_filter"]
          }
        },
        "filter": {
          "autocomplete_filter": {
            "type": "edge_ngram",
            "min_gram": 3,
            "max_gram": 20
          }
        }
      }
    }
  }
}
```

#### Search Service Implementation
```typescript
// search.service.ts
export class SearchService {
  constructor(
    private readonly elasticsearch: ElasticsearchClient,
    private readonly queryBuilder: SearchQueryBuilder
  ) {}

  async searchLeads(
    query: string,
    filters: SearchFilters,
    pagination: PaginationParams
  ): Promise<SearchResults<Lead>> {
    const searchQuery = this.queryBuilder.buildLeadSearch(query, filters);
    
    const [results, total] = await Promise.all([
      this.elasticsearch.search<Lead>({
        index: 'leads-read',
        body: {
          query: searchQuery,
          from: (pagination.page - 1) * pagination.pageSize,
          size: pagination.pageSize,
          sort: this.buildSort(pagination.sort),
          _source: ['id', 'email', 'company', 'partNumber', 'status', 'score', 'createdAt']
        }
      }),
      this.getTotalCount(searchQuery)
    ]);

    return {
      items: results.hits.hits.map(hit => hit._source!),
      total,
      page: pagination.page,
      pageSize: pagination.pageSize,
      hasMore: total > pagination.page * pagination.pageSize
    };
  }
}
```

---

## Worker Service Architecture

### Background Job Processing

#### Queue Architecture
```typescript
// queue.config.ts
export const Queues = {
  EMAIL: {
    name: 'email',
    options: {
      defaultJobOptions: {
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 2000
        },
        removeOnComplete: true,
        removeOnFail: 500 // Keep failed jobs for analysis
      }
    }
  },
  NOTIFICATION: {
    name: 'notification',
    options: {
      defaultJobOptions: {
        attempts: 5,
        backoff: {
          type: 'exponential',
          delay: 1000
        }
      }
    }
  },
  DATA_SYNC: {
    name: 'data-sync',
    options: {
      defaultJobOptions: {
        attempts: 2,
        backoff: {
          type: 'fixed',
          delay: 5000
        }
      }
    }
  }
} as const;
```

#### Worker Implementation
```typescript
// email.worker.ts
export class EmailWorker {
  constructor(
    private readonly queue: Queue,
    private readonly emailService: EmailService,
    private readonly logger: Logger
  ) {}

  async initialize() {
    this.queue.process(EmailJobTypes.WELCOME_EMAIL, 5, this.handleWelcomeEmail.bind(this));
    this.queue.process(EmailJobTypes.DEAL_UPDATE, 3, this.handleDealUpdate.bind(this));
    this.queue.process(EmailJobTypes.LEAD_ASSIGNMENT, 4, this.handleLeadAssignment.bind(this));
    
    this.setupEventListeners();
  }

  private async handleWelcomeEmail(job: Job<WelcomeEmailData>) {
    const { userId, email, firstName } = job.data;
    
    try {
      this.logger.info({ userId, jobId: job.id }, 'Processing welcome email');
      
      await this.emailService.send({
        to: email,
        template: EmailTemplate.WELCOME,
        data: { firstName },
        priority: EmailPriority.HIGH
      });
      
      this.logger.info({ userId, jobId: job.id }, 'Welcome email sent successfully');
    } catch (error) {
      this.logger.error({ userId, jobId: job.id, error }, 'Failed to send welcome email');
      throw error; // Will trigger retry
    }
  }

  private setupEventListeners() {
    this.queue.on('completed', (job) => {
      this.logger.info({ jobId: job.id, type: job.name }, 'Job completed successfully');
    });

    this.queue.on('failed', (job, error) => {
      this.logger.error({ 
        jobId: job.id, 
        type: job.name,
        attempts: job.attemptsMade,
        error 
      }, 'Job failed');
      
      if (job.attemptsMade >= job.opts.attempts!) {
        // Send to dead letter queue for manual review
        this.sendToDeadLetterQueue(job, error);
      }
    });
  }
}
```

### Event-Driven Architecture

#### Event Bus Implementation
```typescript
// event-bus.ts
export class EventBus {
  constructor(private readonly redis: Redis) {}

  async publish<T extends DomainEvent>(
    event: T,
    options: PublishOptions = {}
  ): Promise<void> {
    const eventMessage: EventMessage = {
      id: uuid(),
      type: event.type,
      aggregateId: event.aggregateId,
      aggregateType: event.aggregateType,
      data: event.data,
      metadata: {
        timestamp: new Date().toISOString(),
        version: event.version,
        correlationId: options.correlationId,
        causationId: options.causationId,
        userId: options.userId
      }
    };

    // Publish to Redis Streams
    await this.redis.xAdd(
      `stream:${event.aggregateType}`,
      '*',
      this.serialize(eventMessage)
    );

    // Also publish to pub/sub for real-time notifications
    await this.redis.publish(
      `event:${event.type}`,
      JSON.stringify(eventMessage)
    );
  }

  async subscribe<T extends DomainEvent>(
    eventType: string,
    handler: EventHandler<T>
  ): Promise<void> {
    await this.redis.subscribe(`event:${eventType}`);
    
    this.redis.on('message', (channel, message) => {
      if (channel === `event:${eventType}`) {
        const event: EventMessage = JSON.parse(message);
        handler.handle(event as T);
      }
    });
  }
}
```

---

## Frontend Architecture

### React Application Structure

```
frontend/
├── public/
├── src/
│   ├── App.tsx
│   ├── main.tsx
│   ├── routes/              # Route definitions
│   │   ├── index.tsx
│   │   ├── auth.routes.tsx
│   │   ├── leads.routes.tsx
│   │   └── deals.routes.tsx
│   ├── pages/              # Page components
│   │   ├── login.tsx
│   │   ├── dashboard.tsx
│   │   ├── leads.tsx
│   │   └── deals.tsx
│   ├── components/         # Reusable components
│   │   ├── common/
│   │   │   ├── button.tsx
│   │   │   ├── input.tsx
│   │   │   └── table.tsx
│   │   ├── leads/
│   │   │   ├── lead-form.tsx
│   │   │   ├── lead-list.tsx
│   │   │   └── lead-details.tsx
│   │   └── deals/
│   │       ├── deal-form.tsx
│   │       └── deal-list.tsx
│   ├── hooks/              # Custom React hooks
│   │   ├── use-auth.ts
│   │   ├── use-leads.ts
│   │   └── use-deals.ts
│   ├── stores/             # State management
│   │   ├── auth-store.ts
│   │   ├── leads-store.ts
│   │   └── deals-store.ts
│   ├── services/           # API clients
│   │   ├── api-client.ts
│   │   ├── auth-service.ts
│   │   ├── leads-service.ts
│   │   └── deals-service.ts
│   ├── utils/              # Utilities
│   │   ├── validators.ts
│   │   └── formatters.ts
│   ├── types/              # TypeScript types
│   │   ├── lead.types.ts
│   │   └── deal.types.ts
│   └── styles/             # Styling
│       └── tailwind.css
├── index.html
├── package.json
└── vite.config.ts
```

### State Management with Zustand

```typescript
// stores/leads-store.ts
interface LeadsState {
  leads: Lead[];
  pagination: PaginationInfo;
  filters: LeadFilters;
  loading: boolean;
  error: AppError | null;
  
  // Actions
  fetchLeads: (filters?: LeadFilters) => Promise<void>;
  createLead: (data: CreateLeadData) => Promise<Lead>;
  updateLead: (id: string, data: UpdateLeadData) => Promise<Lead>;
  deleteLead: (id: string) => Promise<void>;
  setFilters: (filters: LeadFilters) => void;
  clearError: () => void;
}

export const useLeadsStore = create<LeadsState>()(
  devtools(
    persist(
      (set, get) => ({
        leads: [],
        pagination: { page: 1, pageSize: 20, total: 0 },
        filters: {},
        loading: false,
        error: null,

        fetchLeads: async (filters = {}) => {
          set({ loading: true, error: null });
          
          try {
            const response = await leadsApi.getLeads({
              ...get().filters,
              ...filters,
              page: get().pagination.page,
              pageSize: get().pagination.pageSize
            });
            
            set({
              leads: response.data,
              pagination: response.pagination,
              loading: false
            });
          } catch (error) {
            set({
              error: { message: 'Failed to fetch leads', code: 'FETCH_ERROR' },
              loading: false
            });
          }
        },

        createLead: async (data) => {
          set({ loading: true, error: null });
          
          try {
            const lead = await leadsApi.createLead(data);
            set(state => ({
              leads: [lead, ...state.leads],
              pagination: {
                ...state.pagination,
                total: state.pagination.total + 1
              },
              loading: false
            }));
            return lead;
          } catch (error) {
            set({
              error: { message: 'Failed to create lead', code: 'CREATE_ERROR' },
              loading: false
            });
            throw error;
          }
        },

        // Additional actions...
      }),
      {
        name: 'leads-storage',
        partialize: (state) => ({ 
          filters: state.filters,
          pagination: state.pagination 
        })
      }
    )
  )
);
```

### API Integration with React Query

```typescript
// hooks/use-leads.ts
export const useLeads = (filters?: LeadFilters) => {
  const queryClient = useQueryClient();
  
  // Query for fetching leads
  const leadsQuery = useQuery({
    queryKey: ['leads', filters],
    queryFn: () => leadsApi.getLeads(filters || {}),
    staleTime: 1000 * 60 * 5, // 5 minutes
    cacheTime: 1000 * 60 * 30, // 30 minutes
    retry: 3,
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000)
  });
  
  // Mutation for creating lead
  const createLeadMutation = useMutation({
    mutationFn: (data: CreateLeadData) => leadsApi.createLead(data),
    onSuccess: (newLead) => {
      // Invalidate and refetch leads
      queryClient.invalidateQueries(['leads']);
      
      // Optimistically update cache
      queryClient.setQueryData(['leads'], (old: any) => ({
        ...old,
        data: [newLead, ...old.data],
        pagination: {
          ...old.pagination,
          total: old.pagination.total + 1
        }
      }));
    }
  });
  
  // Mutation for updating lead
  const updateLeadMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateLeadData }) =>
      leadsApi.updateLead(id, data),
    onSuccess: (updatedLead, { id }) => {
      // Update cached lead data
      queryClient.setQueryData(['leads'], (old: any) => ({
        ...old,
        data: old.data.map((lead: Lead) =>
          lead.id === id ? updatedLead : lead
        )
      }));
      
      // Update individual lead cache
      queryClient.setQueryData(['lead', id], updatedLead);
    }
  });

  return {
    // Queries
    leads: leadsQuery.data,
    isLoading: leadsQuery.isLoading,
    isError: leadsQuery.isError,
    error: leadsQuery.error,
    
    // Mutations
    createLead: createLeadMutation.mutate,
    createLeadAsync: createLeadMutation.mutateAsync,
    updateLead: updateLeadMutation.mutate,
    updateLeadAsync: updateLeadMutation.mutateAsync,
    
    // States
    isCreating: createLeadMutation.isLoading,
    isUpdating: updateLeadMutation.isLoading
  };
};
```

---

## Integration Points

### Service-to-Service Communication

#### 1. Synchronous Communication (REST/HTTP)
```typescript
// services/user-client.service.ts
export class UserServiceClient {
  constructor(private readonly httpClient: HttpClient) {}

  async getUserById(id: string): Promise<User> {
    const response = await this.httpClient.get<User>(
      `${process.env.USERS_SERVICE_URL}/api/v1/users/${id}`,
      {
        headers: {
          'X-Service-Token': process.env.INTER_SERVICE_TOKEN,
          'X-Request-ID': this.generateRequestId()
        },
        timeout: 5000,
        retry: {
          attempts: 3,
          delay: 100
        }
      }
    );
    
    return response.data;
  }
}
```

#### 2. Asynchronous Communication (Events)
```typescript
// events/lead-assigned.event.ts
export interface LeadAssignedEvent extends DomainEvent {
  type: 'lead.assigned';
  aggregateType: 'lead';
  data: {
    leadId: string;
    assignedFrom: string | null;
    assignedTo: string;
    assignedBy: string;
    assignmentReason: string;
  };
}

// handlers/lead-assigned.handler.ts
export class LeadAssignedHandler implements EventHandler<LeadAssignedEvent> {
  constructor(
    private readonly notificationService: NotificationService,
    private readonly userService: UserServiceClient
  ) {}

  async handle(event: LeadAssignedEvent): Promise<void> {
    const { leadId, assignedTo, assignedBy } = event.data;
    
    // Get user details
    const [assignedUser, assigningUser] = await Promise.all([
      this.userService.getUserById(assignedTo),
      this.userService.getUserById(assignedBy)
    ]);

    // Send notification
    await this.notificationService.send({
      type: NotificationType.LEAD_ASSIGNED,
      recipient: assignedUser.email,
      data: {
        leadId,
        assignedBy: assigningUser.fullName,
        assignee: assignedUser.fullName
      },
      priority: NotificationPriority.HIGH
    });
  }
}
```

### External Integration Patterns

#### CRM Integration (CRM-Ultra)
```typescript
// integrations/crm-ultra.client.ts
export class CrmUltraClient {
  private readonly axios: AxiosInstance;
  
  constructor(config: CrmConfig) {
    this.axios = axios.create({
      baseURL: config.apiUrl,
      headers: {
        'X-API-Key': config.apiKey,
        'Content-Type': 'application/json'
      },
      timeout: 10000
    });
    
    // Circuit breaker setup
    this.setupCircuitBreaker();
  }

  async syncLead(lead: Lead): Promise<CrmLead> {
    try {
      const crmLead = this.mapToCrmFormat(lead);
      
      const response = await this.axios.post<CrmLead>(
        '/v2/leads',
        crmLead,
        {
          timeout: 5000,
          // Idempotency key to prevent duplicates
          headers: {
            'X-Idempotency-Key': `lead-${lead.id}`
          }
        }
      );
      
      return response.data;
    } catch (error) {
      if (axios.isAxiosError(error)) {
        if (error.response?.status === 409) {
          // Already exists, try update
          return this.updateLead(lead);
        }
        
        this.logger.error({ leadId: lead.id, error }, 'Failed to sync lead to CRM');
        throw new CrmSyncError('Lead sync failed', { cause: error });
      }
      
      throw error;
    }
  }

  private setupCircuitBreaker(): void {
    const breaker = new CircuitBreaker(
      (request) => this.axios(request),
      {
        timeout: 5000,
        errorThresholdPercentage: 50,
        resetTimeout: 30000,
        rollingCountTimeout: 10000,
        rollingCountBuckets: 10
      }
    );
    
    breaker.on('open', () => {
      this.logger.warn('CRM circuit breaker opened');
      // Trigger alert
    });
    
    breaker.on('halfOpen', () => {
      this.logger.info('CRM circuit breaker half-open');
    });
    
    breaker.on('close', () => {
      this.logger.info('CRM circuit breaker closed');
    });
  }

  private mapToCrmFormat(lead: Lead): CrmLead {
    return {
      externalId: lead.id,
      firstName: lead.firstName,
      lastName: lead.lastName,
      email: lead.email,
      company: lead.company,
      phone: lead.phone,
      status: this.mapStatus(lead.status),
      source: lead.source || 'Parts Business Finder',
      createdAt: lead.createdAt,
      customFields: lead.metadata
    };
  }
}
```

---

## Security Architecture

### Authentication Flow

```typescript
// auth.middleware.ts
export class AuthenticationMiddleware {
  constructor(
    private readonly jwtService: JwtService,
    private readonly userService: UserService,
    private readonly rateLimiter: RateLimiter
  ) {}

  async authenticate(
    request: FastifyRequest,
    reply: FastifyReply
  ): Promise<void> {
    // Rate limiting first
    const clientIp = request.ip;
    const isRateLimited = await this.rateLimiter.isRateLimited(
      clientIp,
      'auth',
      { max: 10, window: '1 minute' }
    );
    
    if (isRateLimited) {
      reply.code(429).send({
        error: 'Too many requests',
        message: 'Authentication rate limit exceeded'
      });
      return;
    }

    // Extract token
    const authHeader = request.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      reply.code(401).send({
        error: 'Unauthorized',
        message: 'Missing or invalid authorization header'
      });
      return;
    }

    const token = authHeader.substring(7);
    
    try {
      // Verify and decode token
      const payload = await this.jwtService.verifyToken(token);
      
      // Check if token is blacklisted
      const isBlacklisted = await this.isTokenBlacklisted(token);
      if (isBlacklisted) {
        reply.code(401).send({
          error: 'Unauthorized',
          message: 'Token has been revoked'
        });
        return;
      }
      
      // Get user from cache or database
      const user = await this.getUser(payload.sub);
      
      if (!user.isActive) {
        reply.code(401).send({
          error: 'Unauthorized',
          message: 'User account is deactivated'
        });
        return;
      }
      
      // Attach user to request
      request.user = user;
      
      // Log successful authentication
      this.logger.info({ 
        userId: user.id, 
        ip: clientIp,
        userAgent: request.headers['user-agent']
      }, 'User authenticated');
      
    } catch (error) {
      if (error instanceof TokenExpiredError) {
        reply.code(401).send({
          error: 'Unauthorized',
          message: 'Token has expired'
        });
      } else {
        reply.code(401).send({
          error: 'Unauthorized',
          message: 'Invalid token'
        });
      }
    }
  }

  private async getUser(userId: string): Promise<User> {
    // Try cache first
    const cachedUser = await this.cache.get(`user:${userId}`);
    if (cachedUser) {
      return JSON.parse(cachedUser);
    }
    
    // Fetch from database
    const user = await this.userService.getUserById(userId);
    
    // Cache for 5 minutes
    await this.cache.setex(
      `user:${userId}`,
      300,
      JSON.stringify(user)
    );
    
    return user;
  }
}
```

---

## Performance Optimization

### Caching Strategy Implementation

```typescript
// cache-manager.ts
export class CacheManager {
  constructor(private readonly redis: Redis) {}

  async getOrSet<T>(
    key: string,
    fetchFn: () => Promise<T>,
    ttl: number = 300 // 5 minutes default
  ): Promise<T> {
    // Try to get from cache
    const cached = await this.redis.get(key);
    
    if (cached) {
      this.logger.debug({ key }, 'Cache hit');
      return JSON.parse(cached);
    }
    
    // Cache miss - fetch from source
    this.logger.debug({ key }, 'Cache miss - fetching data');
    const data = await fetchFn();
    
    // Store in cache with TTL
    await this.redis.setex(key, ttl, JSON.stringify(data));
    
    return data;
  }

  async invalidatePattern(pattern: string): Promise<void> {
    const stream = this.redis.scanStream({
      match: pattern,
      count: 100
    });
    
    const pipeline = this.redis.pipeline();
    let deletedCount = 0;
    
    for await (const keys of stream) {
      if (keys.length > 0) {
        keys.forEach(key => pipeline.del(key));
        deletedCount += keys.length;
      }
    }
    
    await pipeline.exec();
    this.logger.info({ pattern, count: deletedCount }, 'Cache invalidated');
  }

  async getWithStaleWhileRevalidate<T>(
    key: string,
    fetchFn: () => Promise<T>,
    ttl: number = 300,
    staleWhileRevalidate: number = 3600
  ): Promise<T> {
    const extendedKey = `${key}:extended`;
    
    // Try to get from extended cache (includes stale-while-revalidate period)
    const extendedCached = await this.redis.get(extendedKey);
    
    if (extendedCached) {
      const data = JSON.parse(extendedCached);
      
      // Check if within fresh TTL
      const ttlRemaining = await this.redis.ttl(extendedKey);
      
      if (ttlRemaining > staleWhileRevalidate) {
        return data; // Fresh data
      }
      
      // Stale data - return now but refresh in background
      this.logger.debug({ key }, 'Returning stale data, refreshing in background');
      
      // Background refresh (don't await)
      this.refreshInBackground(key, fetchFn, ttl, staleWhileRevalidate);
      
      return data;
    }
    
    // Not in cache at all
    const data = await fetchFn();
    await this.redis.setex(extendedKey, ttl + staleWhileRevalidate, JSON.stringify(data));
    
    return data;
  }

  private async refreshInBackground<T>(
    key: string,
    fetchFn: () => Promise<T>,
    ttl: number,
    staleWhileRevalidate: number
  ): Promise<void> {
    try {
      const data = await fetchFn();
      await this.redis.setex(
        `${key}:extended`,
        ttl + staleWhileRevalidate,
        JSON.stringify(data)
      );
      this.logger.debug({ key }, 'Background refresh completed');
    } catch (error) {
      this.logger.error({ key, error }, 'Background refresh failed');
    }
  }
}
```

### Database Query Optimization

```typescript
// repository/optimized-lead.repository.ts
export class OptimizedLeadRepository {
  constructor(
    private readonly db: DatabasePool,
    private readonly cache: CacheManager
  ) {}

  async findHighValueLeads(
    dealerId: string,
    limit: number = 50
  ): Promise<Lead[]> {
    const cacheKey = `leads:high-value:${dealerId}:${limit}`;
    
    return this.cache.getOrSet(cacheKey, async () => {
      const query = `
        WITH ranked_leads AS (
          SELECT 
            l.*,
            COALESCE(d.assignment_score, 0) as assignment_score,
            COALESCE(p.order_value, 0) as predicted_value,
            ROW_NUMBER() OVER (
              PARTITION BY l.status 
              ORDER BY 
                l.score DESC,
                l.created_at DESC
            ) as priority_rank
          FROM leads l
          LEFT JOIN dealer_lead_scores d 
            ON l.id = d.lead_id AND d.dealer_id = $1
          LEFT JOIN predictive_scores p 
            ON l.id = p.lead_id
          WHERE l.status IN ('new', 'contacted')
            AND (l.assigned_to = $1 OR l.assigned_to IS NULL)
            AND l.score >= 0.7
        )
        SELECT * FROM ranked_leads
        WHERE priority_rank <= 10
        ORDER BY 
          assignment_score DESC,
          predicted_value DESC,
          score DESC
        LIMIT $2
      `;
      
      const result = await this.db.query<Lead>(query, [dealerId, limit]);
      return result.rows;
    }, 60); // Cache for 1 minute
  }

  async getLeadConversionRate(
    leadId: string,
    days: number = 30
  ): Promise<number> {
    const cacheKey = `analytics:conversion-rate:${leadId}:${days}`;
    
    const result = await this.cache.getOrSet(cacheKey, async () => {
      const query = `
        SELECT 
          COALESCE(
            COUNT(CASE WHEN status = 'converted' THEN 1 END)::float / 
            NULLIF(COUNT(CASE WHEN status IN ('converted', 'lost') THEN 1 END), 0),
            0
          ) as conversion_rate
        FROM leads
        WHERE id = $1
          AND created_at >= NOW() - INTERVAL '${days} days'
        GROUP BY id
      `;
      
      const result = await this.db.query<{ conversion_rate: number }>(query, [leadId]);
      return result.rows[0]?.conversion_rate ?? 0;
    }, 300); // Cache for 5 minutes
    
    return result;
  }
}
```

---

## Testing Strategy

### Unit Testing
```typescript
// __tests__/unit/leads.service.test.ts
describe('LeadsService', () => {
  let service: LeadsService;
  let mockRepository: MockLeadsRepository;
  let mockEventPublisher: MockEventPublisher;
  let mockScoringService: MockLeadScoringService;

  beforeEach(() => {
    mockRepository = new MockLeadsRepository();
    mockEventPublisher = new MockEventPublisher();
    mockScoringService = new MockLeadScoringService();
    
    service = new LeadsService(
      mockRepository,
      mockEventPublisher,
      mockScoringService
    );
  });

  describe('createLead', () => {
    it('should create a valid lead', async () => {
      const leadData = createMockLeadData();
      const expectedLead = createMockLead({ ...leadData, id: 'lead-123' });
      
      mockRepository.save.mockResolvedValue(expectedLead);
      mockScoringService.scoreLead.mockResolvedValue(0.85);

      const result = await service.createLead(leadData);

      expect(result).toEqual(expectedLead);
      expect(mockRepository.save).toHaveBeenCalledWith(leadData);
      expect(mockEventPublisher.publish).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'lead.created',
          data: { leadId: 'lead-123' }
        })
      );
    });

    it('should throw validation error for invalid email', async () => {
      const invalidData = createMockLeadData({ email: 'invalid-email' });

      await expect(service.createLead(invalidData)).rejects.toThrow(
        ValidationError
      );
    });

    it('should handle duplicate leads gracefully', async () => {
      const duplicateData = createMockLeadData({ email: 'existing@example.com' });
      mockRepository.findByEmail.mockResolvedValue(
        createMockLead(duplicateData)
      );

      await expect(service.createLead(duplicateData)).rejects.toThrow(
        DuplicateLeadError
      );
    });
  });
});
```

### Integration Testing
```typescript
// __tests__/integration/leads.api.test.ts
describe('Leads API Integration', () => {
  let app: FastifyInstance;
  let db: TestDatabase;
  let redis: TestRedis;

  beforeAll(async () => {
    db = await setupTestDatabase();
    redis = await setupTestRedis();
    app = await buildApp({ db, redis });
    await app.ready();
  });

  afterAll(async () => {
    await app.close();
    await db.cleanup();
    await redis.cleanup();
  });

  describe('POST /api/v1/leads', () => {
    it('should create a lead and return 201', async () => {
      const leadData = {
        firstName: 'John',
        lastName: 'Doe',
        email: 'john@example.com',
        phone: '555-0123',
        company: 'Auto Shop Inc',
        partNumber: 'ABC123',
        quantity: 5
      };

      const response = await app.inject({
        method: 'POST',
        url: '/api/v1/leads',
        payload: leadData,
        headers: {
          'Content-Type': 'application/json'
        }
      });

      expect(response.statusCode).toBe(201);
      
      const lead = JSON.parse(response.payload);
      expect(lead).toMatchObject({
        firstName: 'John',
        lastName: 'Doe',
        email: 'john@example.com',
        status: 'new'
      });
      expect(lead.id).toBeDefined();

      // Verify database persistence
      const dbLead = await db.query(
        'SELECT * FROM leads WHERE id = $1',
        [lead.id]
      );
      expect(dbLead.rows[0]).toBeDefined();

      // Verify event published
      const event = await redis.xRange('stream:lead', '-', '+');
      expect(event.length).toBeGreaterThan(0);
    });

    it('should validate required fields', async () => {
      const invalidData = {
        firstName: 'John'
        // Missing required fields
      };

      const response = await app.inject({
        method: 'POST',
        url: '/api/v1/leads',
        payload: invalidData
      });

      expect(response.statusCode).toBe(400);
      
      const error = JSON.parse(response.payload);
      expect(error.validationErrors).toBeDefined();
    });
  });
});
```

---

## Reference Documentation

- [System Architecture Overview](ARCHITECTURE.md)
- [Architecture Diagrams](ARCHITECTURE-DIAGRAMS.md)
- [Deployment Configuration](../terraform/README.md)
- [API Documentation](./API.md)
- [Database Schema](./DATABASE-SCHEMA.md)

---

## Component Versioning

| Component | Version | Technology | Last Updated |
|-----------|---------|------------|--------------|
| API Services | 2.1.0 | Node.js 20, TypeScript 5.3 | 2025-01-22 |
| Frontend | 2.1.0 | React 18, TypeScript 5.3 | 2025-01-22 |
| Database | 15.4 | PostgreSQL | 2025-01-22 |
| Cache | 7.2.3 | Redis | 2025-01-22 |
| Search | 8.11 | Elasticsearch | 2025-01-22 |