# Parts Business Finder - Change Management System

## Overview

Enterprise-grade Change Management System for the Parts Business Finder platform. This system provides comprehensive control processes, documentation, and code-based implementation for all change types including code, infrastructure, database, configuration, and security changes.

## Features

### Change Types Covered

1. **Code Changes** - Feature additions, bug fixes, refactoring, testing updates
2. **Infrastructure Changes** - Deployment configs, Kubernetes, networking, monitoring
3. **Database Changes** - Schema migrations, data transformations, stored procedures
4. **Configuration Changes** - Environment variables, feature flags, rate limiting
5. **Security Changes** - Patch deployments, vulnerability remediation, certificate updates

### Key Capabilities

- ✅ Comprehensive change request tracking
- ✅ Multi-level approval workflows
- ✅ Risk assessment and impact analysis
- ✅ Automated approval routing
- ✅ Change scheduling with conflict detection
- ✅ Deployment orchestration
- ✅ Automated rollback procedures
- ✅ Real-time monitoring during deployment
- ✅ Complete audit trail and compliance logging
- ✅ Integration with CI/CD pipelines
- ✅ Slack/Email notification system
- ✅ Change analytics and reporting

## Architecture

```mermaid
graph TD
    A[API Layer] --> B[Service Layer]
    B --> C[Database Layer]
    B --> D[Notification Service]
    B --> E[Audit Service]
    B --> F[Impact Analysis Engine]
    B --> G[Approval Workflow Engine]
    B --> H[Deployment Orchestrator]
    C --> I[PostgreSQL]
    D --> J[Slack/Email]
    E --> K[Audit Logs]
```

## Getting Started

### Prerequisites

- Python 3.8+
- PostgreSQL 12+
- Docker (optional, for containerized deployment)

### Installation

```bash
# Clone the repository
git clone <repository-url>
cd change-management-system

# Create and activate virtual environment
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Set up environment variables
cp .env.example .env
# Edit .env with your configuration

# Initialize database
python scripts/init_db.py

# Run the application
python src/main.py
```

### Docker Deployment

```bash
# Build Docker image
docker build -t change-management-system .

# Run container
docker run -d \
  --name change-management \
  -p 8000:8000 \
  -e DATABASE_URL=postgresql://user:password@host:port/database \
  change-management-system
```

## API Documentation

The API is fully documented with OpenAPI/Swagger. After starting the application:

- **Swagger UI**: http://localhost:8000/api/docs
- **ReDoc**: http://localhost:8000/api/redoc
- **OpenAPI JSON**: http://localhost:8000/api/openapi.json

### API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | /api/changes | Create a new change request |
| GET | /api/changes | List change requests with filtering |
| GET | /api/changes/{change_id} | Get change request details |
| PATCH | /api/changes/{change_id} | Update a change request |
| POST | /api/changes/{change_id}/submit | Submit for review |
| POST | /api/changes/{change_id}/approve | Approve a change request |
| POST | /api/changes/{change_id}/reject | Reject a change request |
| POST | /api/changes/{change_id}/schedule | Schedule deployment |
| POST | /api/changes/{change_id}/deploy | Execute deployment |
| POST | /api/changes/{change_id}/rollback | Initiate rollback |
| GET | /api/changes/{change_id}/audit-trail | Get audit trail |
| POST | /api/changes/{change_id}/comments | Add comment |
| POST | /api/changes/{change_id}/attachments | Add attachment |
| POST | /api/changes/{change_id}/cancel | Cancel change request |

## Database Schema

The system uses PostgreSQL with a comprehensive schema covering:

- Change requests and versions
- Affected systems and dependencies
- Approval workflows and history
- Deployment steps and history
- Rollback procedures
- Monitoring metrics
- Audit trail
- Change calendar and scheduling
- Notifications
- Integrations

See `src/database/schema.sql` for complete schema definition.

## Change Management Process

### Standard Change Flow

```mermaid
graph LR
    A[Draft Change] --> B[Submit for Review]
    B --> C[Technical Review]
    C --> D[QA Review]
    D --> E[Security Review if needed]
    E --> F[Operations Review]
    F --> G[CAB Review if needed]
    G --> H[Schedule Deployment]
    H --> I[Deploy Change]
    I --> J[Monitor Deployment]
    J --> K[Post-Deployment Validation]
    K --> L[Change Complete]
```

### Emergency Change Flow

```mermaid
graph LR
    A[Identify Emergency] --> B[Notify Change Manager]
    B --> C[Convene Emergency CAB]
    C --> D[Brief Technical Review]
    D --> E[Brief Security Review]
    E --> F[Emergency Approval]
    F --> G[Immediate Deployment]
    G --> H[Monitor Deployment]
    H --> I[Post-Implementation Review]
```

## Risk Assessment

The system uses a comprehensive risk assessment matrix:

| Risk Level | Impact | Likelihood | Approval Required |
|------------|--------|------------|-------------------|
| Low | Limited | Unlikely | Service Owner + QA |
| Medium | Significant | Possible | Service Owner + Tech Lead + QA |
| High | Widespread | Likely | CAB Review |
| Critical | Catastrophic | Very Likely | CAB + Executive |

## Configuration

### Environment Variables

Copy `.env.example` to `.env` and configure:

```env
# Database
DATABASE_URL=postgresql://user:password@host:port/database

# Application
APP_ENV=production
APP_PORT=8000

# Notifications
SLACK_WEBHOOK_URL=https://hooks.slack.com/services/XXX/YYY/ZZZ
EMAIL_SMTP_HOST=smtp.example.com
```

### Database Setup

```bash
# Create database
createdb change_management

# Run migrations
python scripts/init_db.py
```

## Testing

```bash
# Run tests
pytest tests/

# Run with coverage
pytest --cov=src tests/
```

## Deployment

### Local Development

```bash
python src/main.py
```

### Production

```bash
# Build
python -m pip install --upgrade pip
pip install -r requirements.txt

# Run with gunicorn
gunicorn -k uvicorn.workers.UvicornWorker -w 4 -b 0.0.0.0:8000 src.main:app
```

## Monitoring

The system provides:

- Health check endpoint: `/health`
- Deployment monitoring metrics
- Change success/failure rates
- Approval time metrics
- Rollback statistics

## Integration

### CI/CD Integration

The system integrates with:

- GitHub Actions
- GitLab CI/CD
- Jenkins
- ArgoCD
- Flux

### Notification Integration

- Slack webhooks
- Microsoft Teams
- Email (SMTP)
- PagerDuty
- Opsgenie

### Monitoring Integration

- Prometheus metrics
- Datadog
- New Relic
- CloudWatch

## Documentation

Comprehensive documentation is available in the `docs/` directory:

- `docs/change_management/01_change_management_framework.md` - Framework overview
- `docs/change_management/02_change_request_process.md` - Change request process
- `docs/change_management/03_change_impact_assessment.md` - Impact assessment procedures

## Contributing

1. Fork the repository
2. Create a feature branch
3. Commit your changes
4. Push to the branch
5. Open a pull request

## License

[MIT License](LICENSE)

## Support

For issues and questions:

- Open a GitHub issue
- Contact the maintainers

## Roadmap

Future enhancements:

- Advanced impact analysis automation
- Machine learning for risk prediction
- Calendar view for change scheduling
- Enhanced reporting and analytics
- Mobile notifications
- Chatbot integration for change status
- Automated compliance checking
- Integration with more CI/CD tools
