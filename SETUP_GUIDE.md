# Change Management System - Setup Guide

## Quick Start

### 1. Prerequisites

Ensure you have the following installed:

- **Python 3.8+** - https://www.python.org/downloads/
- **PostgreSQL 12+** - https://www.postgresql.org/download/
- **Git** - https://git-scm.com/downloads
- **Docker** (optional, for containerized deployment) - https://www.docker.com/get-started

### 2. Clone the Repository

```bash
git clone <repository-url>
cd change-management-system
```

### 3. Set Up Virtual Environment

```bash
# Create virtual environment
python -m venv venv

# Activate it
# On Linux/Mac:
source venv/bin/activate

# On Windows:
venv\Scripts\activate
```

### 4. Install Dependencies

```bash
pip install -r requirements.txt
```

### 5. Configure Environment

```bash
# Copy example environment file
cp .env.example .env

# Edit .env with your configuration
nano .env
```

Minimum required configuration:

```env
DATABASE_URL=postgresql://username:password@localhost:5432/change_management
APP_ENV=development
```

### 6. Set Up Database

#### Option A: Local PostgreSQL

```bash
# Create database
createdb change_management

# Initialize schema
python scripts/init_db.py
```

#### Option B: Docker PostgreSQL

```bash
# Run PostgreSQL in Docker
docker run --name change-mgmt-db \
  -e POSTGRES_USER=postgres \
  -e POSTGRES_PASSWORD=postgres \
  -e POSTGRES_DB=change_management \
  -p 5432:5432 \
  -d postgres:14

# Initialize schema
python scripts/init_db.py
```

### 7. Run the Application

```bash
# Start the FastAPI server
python src/main.py
```

The application will be available at:
- **API**: http://localhost:8000
- **Swagger UI**: http://localhost:8000/api/docs
- **ReDoc**: http://localhost:8000/api/redoc

### 8. Verify Installation

```bash
# Check health endpoint
curl http://localhost:8000/health

# Should return: {"status": "healthy", "timestamp": "...", "database": "connected"}
```

## Production Deployment

### 1. Build for Production

```bash
# Install production dependencies
pip install -r requirements.txt --no-dev

# Or use a requirements-prod.txt file
```

### 2. Configure Environment

```bash
# Edit .env for production
nano .env
```

Production configuration:

```env
DATABASE_URL=postgresql://prod_user:secure_password@db-host:5432/change_management
APP_ENV=production
APP_PORT=8000

# Enable authentication
AUTH_ENABLED=true
AUTH_SECRET_KEY=your-very-secure-secret-key-here

# Configure notifications
SLACK_WEBHOOK_URL=https://hooks.slack.com/services/XXX/YYY/ZZZ
EMAIL_SMTP_HOST=smtp.example.com
EMAIL_SMTP_USER=no-reply@example.com
EMAIL_SMTP_PASSWORD=email-password

# Rate limiting
RATE_LIMIT_ENABLED=true
RATE_LIMIT_REQUESTS=100
RATE_LIMIT_WINDOW=60
```

### 3. Run with Gunicorn

```bash
# Install gunicorn
pip install gunicorn

# Run with multiple workers
gunicorn -k uvicorn.workers.UvicornWorker -w 4 -b 0.0.0.0:8000 src.main:app
```

### 4. Docker Deployment

#### Build Docker Image

```bash
# Build the image
docker build -t change-management-system .
```

#### Run Docker Container

```bash
# Run the container
docker run -d \
  --name change-management \
  -p 8000:8000 \
  -e DATABASE_URL=postgresql://user:password@host:port/database \
  -e APP_ENV=production \
  change-management-system
```

#### Docker Compose

Create a `docker-compose.yml` file:

```yaml
version: '3.8'

services:
  app:
    build: .
    ports:
      - "8000:8000"
    environment:
      - DATABASE_URL=postgresql://postgres:postgres@db:5432/change_management
      - APP_ENV=production
    depends_on:
      - db
    restart: unless-stopped

  db:
    image: postgres:14
    environment:
      - POSTGRES_USER=postgres
      - POSTGRES_PASSWORD=postgres
      - POSTGRES_DB=change_management
    volumes:
      - postgres_data:/var/lib/postgresql/data
    ports:
      - "5432:5432"
    restart: unless-stopped

volumes:
  postgres_data:
```

Then run:

```bash
docker-compose up -d
```

### 5. Kubernetes Deployment

#### Create Kubernetes Manifests

Create `kubernetes/deployment.yaml`:

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: change-management
  labels:
    app: change-management
spec:
  replicas: 3
  selector:
    matchLabels:
      app: change-management
  template:
    metadata:
      labels:
        app: change-management
    spec:
      containers:
      - name: change-management
        image: change-management-system:latest
        ports:
        - containerPort: 8000
        env:
        - name: DATABASE_URL
          valueFrom:
            secretKeyRef:
              name: change-management-secrets
              key: database-url
        - name: APP_ENV
          value: "production"
        resources:
          requests:
            cpu: "500m"
            memory: "512Mi"
          limits:
            cpu: "1000m"
            memory: "1Gi"
```

Create `kubernetes/service.yaml`:

```yaml
apiVersion: v1
kind: Service
metadata:
  name: change-management
spec:
  selector:
    app: change-management
  ports:
    - protocol: TCP
      port: 80
      targetPort: 8000
  type: LoadBalancer
```

#### Deploy to Kubernetes

```bash
# Apply Kubernetes manifests
kubectl apply -f kubernetes/

# Check deployment status
kubectl get pods
kubectl get services
```

## Configuration

### Database Configuration

The system supports PostgreSQL. Configure the connection in `.env`:

```env
# Basic connection
DATABASE_URL=postgresql://username:password@host:port/database

# With SSL
DATABASE_URL=postgresql://username:password@host:port/database?sslmode=require

# With connection pooling
DATABASE_URL=postgresql://username:password@host:port/database?min_size=5&max_size=20
```

### Notification Configuration

#### Slack Notifications

```env
SLACK_WEBHOOK_URL=https://hooks.slack.com/services/XXX/YYY/ZZZ
NOTIFICATION_SLACK_ENABLED=true
```

#### Email Notifications

```env
EMAIL_SMTP_HOST=smtp.example.com
EMAIL_SMTP_PORT=587
EMAIL_SMTP_USER=user@example.com
EMAIL_SMTP_PASSWORD=password
EMAIL_FROM_ADDRESS=change-management@example.com
EMAIL_USE_TLS=true
NOTIFICATION_EMAIL_ENABLED=true
```

### Authentication Configuration

```env
AUTH_ENABLED=true
AUTH_SECRET_KEY=your-very-secure-secret-key-here
AUTH_ALGORITHM=HS256
AUTH_TOKEN_EXPIRE_MINUTES=30
```

### Rate Limiting

```env
RATE_LIMIT_ENABLED=true
RATE_LIMIT_REQUESTS=100
RATE_LIMIT_WINDOW=60
```

### CORS Configuration

```env
CORS_ALLOW_ORIGINS=http://localhost:3000,https://your-domain.com
CORS_ALLOW_METHODS=GET,POST,PATCH,DELETE,OPTIONS
CORS_ALLOW_HEADERS=*
```

## Database Management

### Backups

```bash
# Create backup
pg_dump -U postgres -h localhost -p 5432 -d change_management -F c -f change_management_backup.dump

# Restore backup
pg_restore -U postgres -h localhost -p 5432 -d change_management change_management_backup.dump
```

### Schema Migrations

The system uses SQL-based migrations. To add a new migration:

1. Create a new SQL file in `src/database/migrations/`
2. Update the schema in `src/database/schema.sql`
3. Run the migration script

### Database Optimization

```sql
-- Add indexes for performance
CREATE INDEX idx_change_requests_status ON change_requests(status);
CREATE INDEX idx_change_requests_requester_id ON change_requests(requester_id);
CREATE INDEX idx_change_requests_target_date ON change_requests(target_deployment_date);

-- Vacuum and analyze
VACUUM ANALYZE change_requests;
```

## Monitoring and Logging

### Health Checks

```bash
# Check application health
curl http://localhost:8000/health

# Check database health
psql -U postgres -h localhost -c "SELECT 1" change_management
```

### Logging Configuration

```env
LOG_LEVEL=info
LOG_FORMAT=json
LOG_FILE=/var/log/change-management.log
```

### Monitoring Integration

Configure Prometheus metrics:

```python
# Add to src/main.py
from prometheus_fastapi_instrumentator import Instrumentator

Instrumentator().instrument(app).expose(app)
```

## Troubleshooting

### Common Issues

#### Database Connection Errors

**Error**: `Connection refused` or `could not connect to server`

**Solution**:
1. Verify PostgreSQL is running
2. Check connection string in `.env`
3. Verify network connectivity
4. Check firewall settings

```bash
# Test PostgreSQL connection
psql -U postgres -h localhost -p 5432 -d change_management
```

#### Migration Errors

**Error**: `relation already exists`

**Solution**:
1. Check if tables exist
2. Use `drop_tables()` carefully
3. Review migration scripts

```bash
# Reset database (DESTRUCTIVE)
python scripts/init_db.py --reset
```

#### API Errors

**Error**: `404 Not Found`

**Solution**:
1. Check API endpoint URLs
2. Verify application is running
3. Check route definitions

```bash
# Test API endpoint
curl -v http://localhost:8000/api/changes
```

### Debugging

```bash
# Run with debug logging
python src/main.py --log-level debug

# Check database logs
journalctl -u postgresql -f

# Check application logs
tail -f /var/log/change-management.log
```

## Security

### Best Practices

1. **Database Security**:
   - Use strong passwords
   - Enable SSL for database connections
   - Restrict database access to trusted IPs

2. **API Security**:
   - Enable authentication (`AUTH_ENABLED=true`)
   - Use HTTPS in production
   - Implement rate limiting
   - Keep secrets secure

3. **Network Security**:
   - Use firewalls
   - Restrict access to necessary ports
   - Use VPNs for remote access

### Secret Management

Use environment variables or secret management systems:

```bash
# Using .env file
DATABASE_URL=postgresql://user:password@host:db

# Using Kubernetes secrets
kubectl create secret generic change-management-secrets \
  --from-literal=database-url=postgresql://user:password@host:db
```

## Performance Tuning

### Application Performance

```env
# Increase worker count
WORKER_COUNT=8

# Adjust timeout settings
API_TIMEOUT=30
```

### Database Performance

```sql
-- Optimize PostgreSQL
ALTER SYSTEM SET shared_buffers = '4GB';
ALTER SYSTEM SET effective_cache_size = '12GB';
ALTER SYSTEM SET maintenance_work_mem = '1GB';
ALTER SYSTEM SET work_mem = '16MB';
```

## Upgrading

### Version Upgrades

1. **Backup database**
2. **Review changelog**
3. **Update code**
4. **Run migrations**
5. **Test thoroughly**
6. **Deploy to production**

```bash
# Upgrade process
git pull origin main
pip install -r requirements.txt
python scripts/migrate_db.py
```

## Support

### Getting Help

1. **Documentation**: Review this guide and API documentation
2. **Logs**: Check application and database logs
3. **Community**: Ask questions in the project's discussion forum
4. **Issues**: Open a GitHub issue for bugs and feature requests

### Contact

For urgent issues:
- Email: support@example.com
- Slack: #change-management-support
- Phone: +1 (555) 123-4567

## Appendix

### Glossary

- **Change Request**: Formal request to modify a system
- **CAB**: Change Advisory Board - group that reviews high-risk changes
- **RFC**: Request for Change - another term for change request
- **Rollback**: Process of reverting a change
- **Impact Assessment**: Evaluation of change effects
- **Risk Level**: Classification of change risk (Low, Medium, High, Critical)

### Acronyms

- **CR**: Change Request
- **CAB**: Change Advisory Board
- **RFC**: Request for Change
- **SLA**: Service Level Agreement
- **RTO**: Recovery Time Objective
- **RPO**: Recovery Point Objective
- **MTD**: Maximum Tolerable Downtime
- **UAT**: User Acceptance Testing
- **QA**: Quality Assurance
- **CI/CD**: Continuous Integration/Continuous Deployment

### References

- ITIL Change Management
- ISO 20000 Service Management
- NIST Special Publication 800-83
- COBIT 2019 Framework
