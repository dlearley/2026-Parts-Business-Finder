# Environment variables

Maintain a single source of truth for configuration.

## Conventions
- All caps
- Document default, required/optional, and examples
- Never store secrets in git

## Template
| Name | Required | Default | Example | Description |
|---|---:|---|---|---|
| DATABASE_URL | Yes | - | postgres://... | DB connection string |
| REDIS_URL | No | - | redis://... | Cache connection |
