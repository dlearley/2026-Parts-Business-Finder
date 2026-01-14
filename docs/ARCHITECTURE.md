# Architecture Documentation

## System Overview

The 2026 Parts Business Finder is a full-stack web application built with:

- **Frontend:** Next.js 14 (React 18, TypeScript)
- **Backend:** Next.js API Routes
- **Database:** PostgreSQL 15 (RDS)
- **Cache:** Redis 7 (ElastiCache)
- **Container Platform:** AWS ECS Fargate
- **Load Balancer:** AWS Application Load Balancer
- **Infrastructure:** Terraform (IaC)
- **CI/CD:** GitHub Actions

## Component Architecture

```
                   Internet
                      |
                  Route 53
                      |
            Application Load Balancer
                      |
        +-------------+-------------+
        |                           |
   Blue Environment          Green Environment
   (ECS Fargate)             (ECS Fargate)
        |                           |
        +-------------+-------------+
                      |
        +-------------+-------------+
        |             |             |
    RDS Postgres  ElastiCache    S3 Buckets
    (Multi-AZ)      (Redis)      (Assets)
```

## Blue-Green Deployment

- Two identical environments (blue/green)
- Active environment serves production traffic
- Inactive environment receives new deployment
- Traffic switched via ALB target group
- Quick rollback by switching back

## Data Flow

1. User request → Route 53 → ALB
2. ALB → Active target group (blue or green)
3. ECS task processes request
4. Next.js API route → PostgreSQL (via Prisma ORM)
5. Frequently accessed data cached in Redis
6. Response returned to user

## Scaling Strategy

### Horizontal (ECS tasks)

- Auto-scaling based on CPU/Memory
- Min: 2 (staging), 3 (production)
- Max: 10

### Vertical (Instance size)

- Task CPU: 512-1024 vCPU
- Task Memory: 1024-2048 MiB

### Database

- Read replicas for read-heavy queries
- Connection pooling
- Query optimization and indexing

## Security

- TLS/HTTPS enforced
- Secrets in AWS Secrets Manager
- IAM least privilege
- Security groups restrict traffic
- VPC with public/private subnets
- Database in private subnet only

## Monitoring

- CloudWatch for infrastructure metrics
- ECS Container Insights enabled
- Application logs in CloudWatch Logs
- Optional: DataDog/Sentry integration

## Disaster Recovery

- RTO: < 1 hour
- RPO: < 5 minutes
- Automated daily backups (30-day retention)
- Cross-region backup replication (optional)

## Technology Choices

### Next.js

- React framework with SSR/SSG
- API routes for backend logic
- TypeScript for type safety

### PostgreSQL

- ACID compliance
- Strong query performance
- JSON support for flexible data

### Redis

- In-memory cache for fast reads
- Session storage
- Rate limiting

### AWS ECS Fargate

- Serverless containers
- No infrastructure management
- Pay for task runtime only

### Terraform

- Infrastructure as Code
- Version controlled
- Reproducible environments

## Related Documents

- [Deployment Guide](DEPLOYMENT.md)
- [Operations Manual](OPERATIONS.md)
- [Disaster Recovery Plan](DISASTER_RECOVERY.md)
