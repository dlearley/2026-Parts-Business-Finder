# Architecture Diagrams - 2026 Parts Business Finder

## C4 Model Diagrams

### Level 1: System Context Diagram

```mermaid
graph TB
    subgraph "External Systems"
        CRM[CRM-Ultra System]
        Stripe[Stripe Payment Gateway]
        Email[Email Service Provider]
        SMS[SMS Gateway]
        CDN[Cloudflare CDN]
    end
    
    subgraph "Users"
        PartsDealer[Parts Dealer]
        ShopOwner[Auto Shop Owner]
        Admin[System Administrator]
        APIClient[API Client]
    end
    
    subgraph "Parts Business Finder Platform"
        PBF[Parts Business Finder System]
    end
    
    PartsDealer -->|"Searches parts, manages inventory"| PBF
    ShopOwner -->|"Finds parts, places orders"| PBF
    Admin -->|"Manages system, monitors performance"| PBF
    APIClient -->|"API calls"| PBF
    
    PBF -->|"Sync customer data"| CRM
    PBF -->|"Process payments"| Stripe
    PBF -->|"Send notifications"| Email
    PBF -->|"Send alerts"| SMS
    PBF -->|"Serve static assets"| CDN
    
    style PBF fill:#f9f,stroke:#333,stroke-width:4px
    style PartsDealer fill:#bbf,stroke:#333,stroke-width:2px
    style ShopOwner fill:#bbf,stroke:#333,stroke-width:2px
```

**Description**: Shows the Parts Business Finder system as a whole and its interactions with external systems and users.

---

### Level 2: Container Diagram

```mermaid
graph TB
    subgraph "Client Layer"
        WebApp[React Web Application<br/>Browser]
        MobileApp[React Native Mobile App<br/>iOS/Android]
        APIClient[Third-party API Clients]
    end
    
    subgraph "Edge Layer"
        CDN[CloudFront CDN<br/>Static Assets & Caching]
        WAF[AWS WAF<br/>Security & DDoS Protection]
        ALB[Application Load Balancer<br/>Traffic Distribution]
    end
    
    subgraph "API Layer"
        APIGateway[Kong API Gateway<br/>Routing & Rate Limiting]
        AuthService[Authentication Service<br/>JWT & OAuth2]
    end
    
    subgraph "Application Layer"
        LeadsAPI[Leads API<br/>Node.js/Fastify]
        DealsAPI[Deals API<br/>Node.js/Fastify]
        UsersAPI[Users API<br/>Node.js/Fastify]
        ProductsAPI[Products API<br/>Node.js/Fastify]
        SearchAPI[Search API<br/>Node.js/Fastify]
        WebhookAPI[Webhook API<br/>Node.js/Fastify]
    end
    
    subgraph "Data Layer"
        PostgreSQL[(PostgreSQL Cluster<br/>Primary + Read Replicas)]
        Redis[(Redis Cluster<br/>Cache & Sessions)]
        Elasticsearch[(Elasticsearch Cluster<br/>Search & Analytics)]
        S3[(S3 Storage<br/>Files & Backups)]
    end
    
    subgraph "Background Services"
        WorkerService[Worker Service<br/>Background Jobs]
        EventProcessor[Event Processor<br/>Redis Streams]
        CronService[Cron Service<br/>Scheduled Tasks]
    end
    
    subgraph "External Integrations"
        CRM[CRM-Ultra Integration]
        Stripe[Stripe Payment Processing]
        SendGrid[SendGrid Email Service]
        Twilio[Twilio SMS Service]
    end
    
    WebApp --> CDN
    MobileApp --> ALB
    APIClient --> WAF
    
    CDN --> ALB
    WAF --> ALB
    
    ALB --> APIGateway
    APIGateway --> AuthService
    APIGateway --> LeadsAPI
    APIGateway --> DealsAPI
    APIGateway --> UsersAPI
    APIGateway --> ProductsAPI
    APIGateway --> SearchAPI
    APIGateway --> WebhookAPI
    
    LeadsAPI --> PostgreSQL
    LeadsAPI --> Redis
    DealsAPI --> PostgreSQL
    DealsAPI --> Redis
    UsersAPI --> PostgreSQL
    UsersAPI --> Redis
    ProductsAPI --> PostgreSQL
    ProductsAPI --> Elasticsearch
    SearchAPI --> Elasticsearch
    SearchAPI --> Redis
    
    LeadsAPI --> EventProcessor
    DealsAPI --> EventProcessor
    ProductsAPI --> EventProcessor
    
    EventProcessor --> WorkerService
    WorkerService --> CRM
    WorkerService --> Stripe
    WorkerService --> SendGrid
    WorkerService --> Twilio
    WorkerService --> S3
    
    CronService --> PostgreSQL
    CronService --> S3
    
    style APIGateway fill:#f9f,stroke:#333,stroke-width:2px
```

**Description**: Shows the major containers (applications, databases, etc.) that make up the system and their interactions.

---

### Level 3: Component Diagram (Leads Service)

```mermaid
graph TB
    subgraph "Leads API Service"
        direction TB
        Controller[LeadsController<br/>HTTP Request Handler]
        Service[LeadsService<br/>Business Logic]
        Repository[LeadsRepository<br/>Database Access]
        Validation[ValidationService<br/>Input Validation]
        Cache[CacheService<br/>Redis Integration]
        EventPublisher[EventPublisher<br/>Event Emission]
        SearchClient[SearchClient<br/>Elasticsearch Client]
        
        Controller --> Service
        Controller --> Validation
        Service --> Repository
        Service --> Cache
        Service --> EventPublisher
        Service --> SearchClient
        Repository --> Cache
    end
    
    subgraph "External Dependencies"
        PostgreSQL[(PostgreSQL)]
        Redis[(Redis Cache)]
        Elasticsearch[(Elasticsearch)]
        RedisStreams[(Redis Streams)]
    end
    
    Repository --> PostgreSQL
    Cache --> Redis
    SearchClient --> Elasticsearch
    EventPublisher --> RedisStreams
    
    style Controller fill:#bbf,stroke:#333,stroke-width:2px
    style Service fill:#bbf,stroke:#333,stroke-width:2px
```

**Description**: Shows the internal components of the Leads API service and their relationships.

---

### Level 4: Code Diagram (Leads Creation Flow)

```mermaid
sequenceDiagram
    participant Client
    participant Controller
    participant Validation
    participant Service
    participant Repository
    participant Cache
    participant EventPublisher
    participant PostgreSQL
    participant Redis
    participant RedisStreams
    
    Client->>Controller: POST /api/leads
    Controller->>Validation: validateRequest()
    alt Validation Failed
        Validation-->>Client: 400 Bad Request
    else Validation Passed
        Validation-->>Controller: Valid data
        Controller->>Service: createLead(data)
        Service->>Cache: getCachedData()
        Cache-->>Service: Cached data or null
        Service->>Repository: saveLead(data)
        Repository->>PostgreSQL: INSERT INTO leads
        PostgreSQL-->>Repository: Lead record
        Repository-->>Service: Created lead
        Service->>Cache: setCachedData(lead)
        Cache-->>Service: Cached
        Service->>EventPublisher: publish('lead.created', lead)
        EventPublisher->>RedisStreams: XADD lead:events
        RedisStreams-->>EventPublisher: Event ID
        EventPublisher-->>Service: Published
        Service-->>Controller: Lead DTO
        Controller-->>Client: 201 Created + Lead
    end
```

---

## Data Flow Diagrams

### User Registration Flow

```mermaid
graph LR
    A[User Submits Registration Form] --> B[Frontend Validation]
    B --> C[API Gateway]
    C --> D[Users Service]
    D --> E{Email Exists?}
    E -->|Yes| F[Return Error 409]
    E -->|No| G[Hash Password]
    G --> H[Create User Record]
    H --> I[Generate JWT Token]
    I --> J[Cache User Session]
    J --> K[Send Welcome Email via Queue]
    K --> L[Return Success Response]
    
    style D fill:#bbf,stroke:#333,stroke-width:2px
    style H fill:#bfb,stroke:#333,stroke-width:2px
```

### Search Request Flow

```mermaid
graph TD
    A[User Search Query] --> B[Search API]
    B --> C{Cache Hit?}
    C -->|Yes| D[Return Cached Results]
    C -->|No| E[Query Elasticsearch]
    E --> F{Results Found?}
    F -->|Yes| G[Format Results]
    F -->|No| H[Query PostgreSQL]
    H --> I[Format Results]
    G --> J[Cache Results]
    I --> J
    J --> K[Return Results]
    
    style B fill:#bbf,stroke:#333,stroke-width:2px
    style J fill:#ffb,stroke:#333,stroke-width:2px
```

### Order Processing Flow

```mermaid
graph TD
    A[Order Submitted] --> B[Validate Order]
    B --> C{Validation OK?}
    C -->|No| D[Return Validation Errors]
    C -->|Yes| E[Create Order in DB]
    E --> F[Process Payment via Stripe]
    F --> G{Payment Success?}
    G -->|No| H[Update Order Status: Failed]
    G -->|Yes| I[Update Order Status: Paid]
    I --> J[Send Order Confirmation]
    J --> K[Publish Order Event]
    K --> L[Return Order Confirmation]
    
    style F fill:#bbf,stroke:#333,stroke-width:2px
    style J fill:#bfb,stroke:#333,stroke-width:2px
```

---

## Deployment Architecture

### Kubernetes Cluster Architecture

```mermaid
graph TB
    subgraph "AWS VPC"
        subgraph "Public Subnet (AZ1)"
            NAT1[NAT Gateway]
            LB1[Load Balancer<br/>Public Endpoint]
        end
        
        subgraph "Public Subnet (AZ2)"
            NAT2[NAT Gateway]
            LB2[Load Balancer<br/>Standby]
        end
        
        subgraph "Private Subnet (AZ1)"
            Worker1[Worker Node 1<br/>k8s Node]
            Pod11[API Gateway Pod]
            Pod12[Leads API Pod]
            Pod13[Deals API Pod]
            
            Worker1 --- Pod11
            Worker1 --- Pod12
            Worker1 --- Pod13
        end
        
        subgraph "Private Subnet (AZ2)"
            Worker2[Worker Node 2<br/>k8s Node]
            Pod21[API Gateway Pod]
            Pod22[Users API Pod]
            Pod23[Products API Pod]
            
            Worker2 --- Pod21
            Worker2 --- Pod22
            Worker2 --- Pod23
        end
        
        subgraph "Database Subnet (AZ1)"
            DB1[(PostgreSQL Primary)]
            Redis1[(Redis Master)]
        end
        
        subgraph "Database Subnet (AZ2)"
            DB2[(PostgreSQL Replica)]
            Redis2[(Redis Replica)]
        end
        
        subgraph "Database Subnet (AZ3)"
            DB3[(PostgreSQL Replica)]
            Redis3[(Redis Replica)]
        end
    end
    
    Internet[Internet] --> LB1
    Internet --> LB2
    
    LB1 --> Pod11
    LB2 --> Pod21
    
    Pod12 --> DB1
    Pod12 --> DB2
    Pod13 --> DB1
    Pod22 --> DB1
    Pod23 --> DB2
    
    Pod11 --> Redis1
    Pod12 --> Redis1
    Pod22 --> Redis2
    
    style LB1 fill:#bbf,stroke:#333,stroke-width:2px
    style DB1 fill:#fbb,stroke:#333,stroke-width:2px
    style Redis1 fill:#ffb,stroke:#333,stroke-width:2px
```

### Multi-Environment Deployment

```mermaid
graph LR
    subgraph "Development Environment"
        DEV[Dev K8s Cluster<br/>Auto-deploy on commit]
    end
    
    subgraph "Staging Environment"
        STG[Staging K8s Cluster<br/>copy of Production]
    end
    
    subgraph "Production Environment"
        PROD1[Production AZ1<br/>Primary Region]
        PROD2[Production AZ2<br/>Standby Region]
    end
    
    Developer[Developer] -->|"git push"| DEV
    DEV -->|"Manual Promotion"| STG
    STG -->|"Approved Release"| PROD1
    PROD1 -->|"Replication"| PROD2
    
    style DEV fill:#bfb,stroke:#333,stroke-width:1px
    style STG fill:#ffb,stroke:#333,stroke-width:2px
    style PROD1 fill:#fbb,stroke:#333,stroke-width:3px
```

---

## Network Topology

### Complete Network Architecture

```mermaid
graph TB
    subgraph "Internet"
        User[End User]
        APIClient[API Client]
    end
    
    subgraph "Edge Layer (Public)"
        CloudFront[CloudFront CDN]
        WAF[AWS WAF]
        Route53[Route53 DNS]
    end
    
    subgraph "DMZ (Public Subnet)"
        ALB[Application Load Balancer]
        Bastion[Bastion Host<br/>SSH Access]
    end
    
    subgraph "Application Layer (Private Subnet)"
        Kong[Kong API Gateway]
        Istio[Istio Service Mesh]
        APIServices[API Services<br/>Microservices]
    end
    
    subgraph "Data Layer (Private Subnet)"
        Postgres[(PostgreSQL RDS)]
        Redis[(Redis ElastiCache)]
        ES[(Elasticsearch)]
    end
    
    subgraph "Security & Management"
        Secrets[AWS Secrets Manager]
        IAM[IAM Roles & Policies]
        KMS[KMS Key Management]
    end
    
    User --> Route53
    APIClient --> Route53
    Route53 --> CloudFront
    Route53 --> ALB
    
    CloudFront --> WAF
    WAF --> ALB
    
    ALB --> Kong
    Bastion --> APIServices
    
    Kong --> Istio
    Istio --> APIServices
    
    APIServices --> Postgres
    APIServices --> Redis
    APIServices --> ES
    
    APIServices --> Secrets
    APIServices --> IAM
    
    style Istio fill:#bbf,stroke:#333,stroke-width:2px
    style Postgres fill:#fbb,stroke:#333,stroke-width:2px
```

---

## Load Balancing Flow

### Request Routing Flow

```mermaid
sequenceDiagram
    participant Client
    participant Route53
    participant CloudFront
    participant ALB
    participant Kong
    participant Istio
    participant ServicePod
    
    Client->>Route53: Resolve api.partsfinder.com
    Route53-->>Client: ALB IP Addresses
    
    Client->>CloudFront: HTTPS Request
    CloudFront->>ALB: Forward Request
    
    ALB->>ALB: Select Target Group
    ALB->>ALB: Health Check Verification
    ALB->>ALB: Load Balancing Algorithm (Least Outstanding)
    
    ALB->>Kong: Route to Kong Pod
    Kong->>Kong: Authentication & Rate Limiting
    Kong->>Kong: Route to Service
    
    Kong->>Istio: Service-to-Service Call
    Istio->>Istio: mTLS & Authorization
    Istio->>ServicePod: Route to Service Pod
    
    ServicePod-->>Istio: Response
    Istio-->>Kong: Response
    Kong-->>ALB: Response
    ALB-->>CloudFront: Response
    CloudFront-->>Client: Response
```

### Database Connection Pooling

```mermaid
graph LR
    API1[API Service 1]
    API2[API Service 2]
    API3[API Service 3]
    
    PGBouncer[PgBouncer<br/>Connection Pool]
    
    DB1[(PostgreSQL Master)]
    DB2[(PostgreSQL Replica 1)]
    DB3[(PostgreSQL Replica 2)]
    
    API1 --> PGBouncer
    API2 --> PGBouncer
    API3 --> PGBouncer
    
    PGBouncer --> DB1
    PGBouncer --> DB2
    PGBouncer --> DB3
    
    style PGBouncer fill:#bbf,stroke:#333,stroke-width:2px
    style DB1 fill:#fbb,stroke:#333,stroke-width:2px
```

---

## Integration Architecture

### CRM Integration Flow

```mermaid
graph TD
    A[Lead Created in Platform] --> B[Event Published to Queue]
    B --> C[CRM Worker Picks Up Event]
    C --> D{CRM Available?}
    D -->|No| E[Retry with Exponential Backoff]
    D -->|Yes| F[Map Data to CRM Schema]
    F --> G[Send to CRM-Ultra API]
    G --> H{Success?}
    H -->|No| I[Log Error & Alert]
    H -->|Yes| J[Update Sync Status]
    J --> K[Audit Log Entry]
    
    style B fill:#bbf,stroke:#333,stroke-width:2px
    style C fill:#bfb,stroke:#333,stroke-width:2px
```

### Payment Processing Flow

```mermaid
graph TD
    A[Order Submitted] --> B[Create Payment Intent]
    B --> C[Stripe API Call]
    C --> D{Approved?}
    D -->|No| E[Update Order: Payment Failed]
    D -->|Yes| F[Update Order: Payment Successful]
    F --> G[Generate Invoice]
    G --> H[Send Confirmation Email]
    H --> I[Publish Order Event]
    I --> J[Update Inventory]
    
    style C fill:#bbf,stroke:#333,stroke-width:2px
    style F fill:#bfb,stroke:#333,stroke-width:2px
```

---

## Caching Strategy

### Multi-Layer Cache Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                      Client Browser Cache                    │
│  (Static assets, API responses with appropriate headers)    │
└──────────────────────────────┬──────────────────────────────┘
                               │
                               ▼
┌─────────────────────────────────────────────────────────────┐
│                       CDN Cache (CloudFront)                │
│  (Static assets, API responses, full page caches)           │
└──────────────────────────────┬──────────────────────────────┘
                               │
                               ▼
┌─────────────────────────────────────────────────────────────┐
│                     Application Cache (Redis)                │
│  (Session data, query results, computed data, rate limits)  │
└──────────────────────────────┬──────────────────────────────┘
                               │
                               ▼
┌─────────────────────────────────────────────────────────────┐
│                        Database Cache                        │
│  (Query cache, buffer pool, materialized views)            │
└─────────────────────────────────────────────────────────────┘
```

### Cache Invalidation Flow

```mermaid
graph TD
    A[Data Update Request] --> B[Update Primary Database]
    B --> C[Database Transaction Committed]
    C --> D[Publish Cache Invalidation Event]
    D --> E[Invalidate Application Cache]
    E --> F[Invalidate CDN Cache]
    F --> G[Purge Related Cache Entries]
    G --> H[Broadcast to All Nodes]
    H --> I[Return Updated Data]
    
    style D fill:#bbf,stroke:#333,stroke-width:2px
    style H fill:#ffb,stroke:#333,stroke-width:2px
```

---

## Monitoring & Observability Architecture

### Metrics Collection Pipeline

```mermaid
graph TB
    App[Application Services]
    Infra[Infrastructure]
    K8s[Kubernetes Cluster]
    
    Prometheus[Prometheus Server]
    Grafana[Grafana Dashboards]
    Loki[Loki Log Aggregation]
    Jaeger[Jaeger Distributed Tracing]
    
    AlertManager[AlertManager]
    PagerDuty[PagerDuty]
    Slack[Slack Notifications]
    
    App --> Prometheus
    App --> Loki
    App --> Jaeger
    
    Infra --> Prometheus
    K8s --> Prometheus
    K8s --> Loki
    
    Prometheus --> AlertManager
    Prometheus --> Grafana
    Loki --> Grafana
    Jaeger --> Grafana
    
    AlertManager --> PagerDuty
    AlertManager --> Slack
    
    style Prometheus fill:#bbf,stroke:#333,stroke-width:2px
    style Grafana fill:#fbf,stroke:#333,stroke-width:2px
    style AlertManager fill:#fbb,stroke:#333,stroke-width:2px
```

---

## References

- [System Architecture Overview](./ARCHITECTURE.md)
- [Component Design Details](./COMPONENT-DESIGN.md)
- [Deployment Architecture](./DEPLOYMENT.md)
- [Network Configuration](./NETWORK-CONFIG.md)
- [Monitoring Setup](./MONITORING.md)

---

## Diagram Versioning

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0 | 2025-01-22 | Platform Team | Initial architecture diagrams |
| 1.1 | TBD | TBD | TBD |

---

## How to Update These Diagrams

These diagrams use Mermaid syntax and can be rendered in:
1. GitHub markdown files
2. GitLab wiki pages
3. VS Code with Mermaid extension
4. Online Mermaid Live Editor

To update:
1. Edit this file directly
2. Test rendering before committing
3. Update version table above
4. Submit for architecture review