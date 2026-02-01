# Deployment Guide

## Prerequisites

### Infrastructure Requirements
- **Server**: Minimum 2 CPU cores, 4GB RAM (production recommended: 4+ cores, 8GB+ RAM)
- **Database**: PostgreSQL 15+ with sufficient storage
- **Redis** (optional but recommended): For caching and session management
- **SSL Certificate**: Valid TLS certificate from trusted CA
- **Domain**: Configured DNS records

### External Services
- **Stripe Account**: Production Stripe account with API keys
- **Email Service**: SMTP server for transactional emails (e.g., SendGrid, Mailgun, AWS SES)
- **Monitoring**: Application monitoring (e.g., New Relic, Datadog, Sentry)
- **Logging**: Centralized logging service (e.g., Loggly, CloudWatch, ELK Stack)

## Deployment Options

### Option 1: Docker Compose (Simple)

Best for: Small to medium deployments, quick setup

```bash
# Clone repository
git clone <repository-url>
cd payment-processing-system

# Create .env file with production values
cp .env.example .env
# Edit .env with production credentials

# Start services
docker-compose up -d

# Run database migrations
docker-compose exec app npm run prisma:migrate

# Seed initial data
docker-compose exec app npm run prisma:seed
```

### Option 2: Kubernetes (Scalable)

Best for: Large-scale deployments, auto-scaling, high availability

```yaml
# deployment.yaml (example)
apiVersion: apps/v1
kind: Deployment
metadata:
  name: payment-api
spec:
  replicas: 3
  selector:
    matchLabels:
      app: payment-api
  template:
    metadata:
      labels:
        app: payment-api
    spec:
      containers:
      - name: app
        image: your-registry/payment-api:latest
        ports:
        - containerPort: 3000
        env:
        - name: DATABASE_URL
          valueFrom:
            secretKeyRef:
              name: app-secrets
              key: database-url
        - name: STRIPE_SECRET_KEY
          valueFrom:
            secretKeyRef:
              name: app-secrets
              key: stripe-secret-key
        resources:
          requests:
            memory: "512Mi"
            cpu: "500m"
          limits:
            memory: "1Gi"
            cpu: "1000m"
        livenessProbe:
          httpGet:
            path: /health/live
            port: 3000
          initialDelaySeconds: 30
          periodSeconds: 10
        readinessProbe:
          httpGet:
            path: /health/ready
            port: 3000
          initialDelaySeconds: 5
          periodSeconds: 5
---
apiVersion: v1
kind: Service
metadata:
  name: payment-api
spec:
  selector:
    app: payment-api
  ports:
  - port: 80
    targetPort: 3000
  type: LoadBalancer
```

### Option 3: Cloud Platform Services

#### AWS Deployment
- **ECS/Fargate**: Container-based deployment
- **RDS**: Managed PostgreSQL
- **ElastiCache**: Managed Redis
- **ALB**: Application Load Balancer with SSL
- **CloudWatch**: Monitoring and logging

#### Google Cloud Deployment
- **Cloud Run**: Serverless container deployment
- **Cloud SQL**: Managed PostgreSQL
- **Memorystore**: Managed Redis
- **Cloud Load Balancing**: Global load balancing
- **Cloud Monitoring**: Observability

#### Azure Deployment
- **Azure Container Instances**: Container-based deployment
- **Azure Database for PostgreSQL**: Managed database
- **Azure Cache for Redis**: Managed Redis
- **Application Gateway**: Load balancing with WAF
- **Azure Monitor**: Monitoring and logging

## Pre-Deployment Checklist

### Security
- [ ] SSL/TLS certificate installed and configured
- [ ] Firewall rules configured (only necessary ports open)
- [ ] Environment variables set correctly
- [ ] Secrets managed securely (not committed to git)
- [ ] Security groups/network ACLs configured
- [ ] Database encryption enabled
- [ ] Backup strategy in place
- [ ] Rate limiting configured

### Stripe Configuration
- [ ] Production Stripe API keys configured
- [ ] Webhook endpoints configured in Stripe dashboard
- [ ] Webhook signing secret set
- [ ] Product and pricing objects created (if applicable)
- [ ] Test transactions completed successfully

### Database
- [ ] PostgreSQL instance provisioned
- [ ] Database connection string configured
- [ ] Migrations run successfully
- [ ] Initial data seeded
- [ ] Read replica configured (if needed)
- [ ] Connection pooling configured
- [ ] Backup schedule configured

### Email Configuration
- [ ] SMTP credentials configured
- [ ] SPF/DKIM/DMARC records set up
- [ ] Email templates tested
- [ ] Sending limits confirmed with provider

### Monitoring & Logging
- [ ] Application monitoring set up
- [ ] Error tracking configured
- [ ] Log aggregation configured
- [ ] Alert rules defined
- [ ] Uptime monitoring configured
- [ ] Performance monitoring enabled

### Application Configuration
- [ ] CORS configured for frontend domain
- [ ] Frontend URL set correctly
- [ ] Payment processing limits configured
- [ ] Feature flags set appropriately
- [ ] Timezone configuration correct

## Deployment Steps

### 1. Prepare Server

```bash
# Update system packages
sudo apt update && sudo apt upgrade -y

# Install Docker (if not using Docker Compose)
curl -fsSL https://get.docker.com -o get-docker.sh
sudo sh get-docker.sh

# Install Docker Compose
sudo curl -L "https://github.com/docker/compose/releases/latest/download/docker-compose-$(uname -s)-$(uname -m)" -o /usr/local/bin/docker-compose
sudo chmod +x /usr/local/bin/docker-compose

# Create application directory
sudo mkdir -p /opt/payment-api
sudo chown $USER:$USER /opt/payment-api
cd /opt/payment-api
```

### 2. Deploy Application

```bash
# Clone repository
git clone <repository-url> .
git checkout production

# Create environment file
cp .env.example .env
nano .env  # Edit with production values

# Build Docker images
docker-compose build

# Start services
docker-compose up -d

# Run migrations
docker-compose exec app npm run prisma:migrate

# Seed initial data
docker-compose exec app npm run prisma:seed

# Check logs
docker-compose logs -f app
```

### 3. Configure Nginx (Reverse Proxy)

```nginx
# /etc/nginx/sites-available/payment-api
upstream payment_api {
    server 127.0.0.1:3000;
}

server {
    listen 80;
    server_name api.partsbusinessfinder.com;
    return 301 https://$server_name$request_uri;
}

server {
    listen 443 ssl http2;
    server_name api.partsbusinessfinder.com;

    ssl_certificate /etc/ssl/certs/api.partsbusinessfinder.com.crt;
    ssl_certificate_key /etc/ssl/private/api.partsbusinessfinder.com.key;
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers HIGH:!aNULL:!MD5;

    # Security headers
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header X-XSS-Protection "1; mode=block" always;
    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;

    # Client max body size for large payloads
    client_max_body_size 10M;

    location / {
        proxy_pass http://payment_api;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
        proxy_read_timeout 300s;
        proxy_connect_timeout 75s;
    }

    # Health check endpoint
    location /health {
        proxy_pass http://payment_api;
        access_log off;
    }
}
```

### 4. Configure SSL Certificate

```bash
# Using Let's Encrypt (Certbot)
sudo apt install certbot python3-certbot-nginx -y
sudo certbot --nginx -d api.partsbusinessfinder.com

# Auto-renewal is configured automatically
sudo certbot renew --dry-run
```

### 5. Verify Deployment

```bash
# Check service status
docker-compose ps

# Check health endpoint
curl https://api.partsbusinessfinder.com/health/detailed

# Check detailed health
curl https://api.partsbusinessfinder.com/health/detailed

# Test payment creation
curl -X POST https://api.partsbusinessfinder.com/api/v1/payments/create \
  -H "Content-Type: application/json" \
  -d '{
    "amount": 1.00,
    "currency": "usd",
    "customerEmail": "test@example.com"
  }'
```

### 6. Configure Stripe Webhooks

1. Log in to Stripe Dashboard
2. Go to Developers → Webhooks
3. Add endpoint: `https://api.partsbusinessfinder.com/api/v1/webhooks/stripe`
4. Select events to receive:
   - payment_intent.succeeded
   - payment_intent.payment_failed
   - payment_intent.canceled
   - charge.refunded
   - charge.dispute.created
   - charge.dispute.updated
   - charge.dispute.closed
   - customer.subscription.created
   - customer.subscription.updated
   - customer.subscription.deleted
   - invoice.payment_succeeded
   - invoice.payment_failed
5. Copy webhook signing secret to `.env` file
6. Restart application

## Post-Deployment Tasks

### 1. Monitor Initial Traffic
```bash
# View real-time logs
docker-compose logs -f app

# Check error logs
tail -f logs/error.log

# Check payment logs
tail -f logs/payments.log
```

### 2. Set Up Monitoring Alerts
- High error rate (>5%)
- Failed payment rate (>2%)
- API response time >2s
- Database connection failures
- Disk space >80%
- Memory usage >85%

### 3. Configure Automated Backups
```bash
# PostgreSQL backup (cron job)
0 2 * * * pg_dump -U postgres payment_db | gzip > /backups/payment_db_$(date +\%Y\%m\%d).sql.gz

# Keep backups for 30 days
0 3 * * * find /backups -name "payment_db_*.sql.gz" -mtime +30 -delete
```

### 4. Set Up Log Rotation
```bash
# /etc/logrotate.d/payment-api
/opt/payment-api/logs/*.log {
    daily
    missingok
    rotate 14
    compress
    delaycompress
    notifempty
    create 0644 www-data www-data
    sharedscripts
    postrotate
        docker-compose exec app pkill -USR1 -f node
    endscript
}
```

### 5. Performance Tuning
- Adjust database connection pool size
- Configure Redis caching for frequently accessed data
- Enable CDN for invoice PDFs
- Optimize database queries
- Configure load balancing if using multiple instances

## Scaling

### Horizontal Scaling
```yaml
# docker-compose.yml (example)
version: '3.8'
services:
  app:
    deploy:
      replicas: 3
```

### Database Scaling
- Add read replicas for reporting
- Implement connection pooling (PgBouncer)
- Partition large tables by date

### Caching Strategy
- Cache exchange rates (1 hour TTL)
- Cache tax rates (24 hours TTL)
- Cache customer data (30 minutes TTL)
- Use Redis for session management

## Monitoring

### Key Metrics to Monitor
- Request rate and latency
- Payment success rate (>99% target)
- Error rate
- Database query performance
- Redis hit rate
- Stripe API response time
- Fraud detection rate

### Alert Thresholds
- Payment success rate < 98%
- Error rate > 2%
- Response time p95 > 2s
- Database connection failures
- Disk space > 80%

## Troubleshooting

### Common Issues

**Issue**: Payments failing with "Webhook signature verification failed"
**Solution**: Verify STRIPE_WEBHOOK_SECRET is correct and matches the webhook in Stripe dashboard

**Issue**: Database connection errors
**Solution**: Check DATABASE_URL, ensure database is accessible, check connection limits

**Issue**: High memory usage
**Solution**: Increase memory limits, implement connection pooling, enable caching

**Issue**: Slow API response times
**Solution**: Check database queries, enable Redis caching, consider horizontal scaling

## Rollback Procedure

```bash
# View deployed versions
docker images

# Rollback to previous version
docker-compose down
docker-compose pull payment-api:previous-version
docker-compose up -d

# Rollback database if needed
docker-compose exec app npm run prisma:migrate resolve --rolled-back [migration-name]
```

## Maintenance

### Regular Tasks
- Daily: Monitor error logs and payment success rates
- Weekly: Review fraud detection logs and adjust rules
- Monthly: Review and optimize database queries
- Quarterly: Review and update security patches
- Annually: PCI compliance assessment

## Security Best Practices

1. **Regular Updates**: Keep dependencies updated
2. **Access Control**: Use least privilege for database and API access
3. **Secrets Rotation**: Rotate API keys and secrets regularly
4. **Audit Logs**: Regularly review audit logs for suspicious activity
5. **Penetration Testing**: Perform regular security assessments
6. **Incident Response**: Have documented incident response procedures
