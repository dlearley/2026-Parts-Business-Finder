# Deployment Pipeline Validation (Phase 10.5)

This repository contains a small TypeScript/Express service plus supporting CI/CD, Docker, Kubernetes, and validation documentation used to validate an end-to-end deployment pipeline.

## Local development

Requirements: Node.js >= 20

```bash
npm install
npm run dev
```

Service endpoints:
- `GET /healthz`
- `GET /readyz`
- `GET /api/version`
- `POST /api/echo` `{ "message": "..." }`

## Quality gates (what CI enforces)

```bash
npm run format:check
npm run lint
npm run typecheck
npm run test:coverage
```

## Docker

```bash
docker build -t deployment-pipeline-validation:local .
docker run -p 3000:3000 deployment-pipeline-validation:local
```

## Documentation

See `docs/phase-10.5-deployment-pipeline-validation.md` for the full validation checklist, failure scenarios, and sign-off template.
