# 2026 Parts Business Finder — Deployment & Operations

This repository contains deployment strategy documentation, infrastructure-as-code (Terraform), and operational scripts/runbooks for the 2026 Parts Business Finder application.

## Contents

- **CI/CD:** `.github/workflows/ci-cd.yml`
- **Infrastructure (Terraform):** `infrastructure/`
- **Operational scripts:** `scripts/`
- **Runbooks and docs:** `docs/`
- **Containerization:** `Dockerfile`, `docker-compose.prod.yml`
- **Environment template:** `.env.example`

## Quick Start

### 1. Environment Variables

Copy the template:

```bash
cp .env.example .env
```

### 2. Run Locally (Production-like)

```bash
docker compose -f docker-compose.prod.yml up --build
```

### 3. Terraform

See: `infrastructure/README.md`

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [Deployment Guide](docs/DEPLOYMENT.md)
- [Operations Manual](docs/OPERATIONS.md)
- [Disaster Recovery](docs/DISASTER_RECOVERY.md)
- [Release Process](docs/RELEASE_PROCESS.md)
- [SLA](docs/SLA.md)
- [Maintenance](docs/MAINTENANCE.md)
- [Troubleshooting](docs/TROUBLESHOOTING.md)

## Runbooks

See `docs/runbooks/`:

- Deployment
- Incident Response
- Database Maintenance
- Security Incident
- Performance
- Scaling
