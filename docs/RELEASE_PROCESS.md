# Release Management Process

## Goals

- Predictable, low-risk releases
- Strong audit trail
- Fast rollback
- Clear communication

## Versioning

Semantic Versioning: `MAJOR.MINOR.PATCH` (e.g., 1.2.3)

- **MAJOR:** Breaking changes
- **MINOR:** New features (backwards compatible)
- **PATCH:** Bug fixes

## Release Lifecycle

### 1. Planning

- Define release scope
- Identify dependencies
- Plan testing strategy
- Schedule release window
- Assign roles (release captain, on-call, comms)

### 2. Development

- Work on feature branches
- Require code review (2+ approvals for production-impacting changes)
- Merge into `develop`
- CI runs on all PRs and pushes

### 3. Staging

- Deploy `develop` → staging automatically
- Run full test suite
- Run smoke tests + post-deploy checks
- Optional UAT
- Security scans must pass

### 4. Production Release

- Create release pull request from `develop` → `main`
- Ensure staging is green
- Tag release on merge
- Deploy with blue-green deployment
- Monitor for at least 1 hour after major release

### 5. Post-Release

- Validate SLAs
- Review errors and performance regressions
- Create follow-up tickets
- Document lessons learned

## Release Notes Template

```markdown
# Version X.Y.Z - Release Notes

## New Features
- 

## Bug Fixes
- 

## Breaking Changes
- 

## Migration Guide
- 

## Performance
- 
```

## Hotfix Process

- Create hotfix branch from `main`
- Apply minimal change
- CI must pass
- Deploy using same blue-green flow
- Backport to `develop`

## Rollback

- Automatic rollback via CI for health degradation
- Manual rollback via runbook:

```bash
./scripts/deploy/manual-rollback.sh list
./scripts/deploy/manual-rollback.sh rollback <version-id>
```

## Audit Trail

- CI logs and artifacts
- Deployment record files in `deployments/`
- Terraform plan/apply logs

## Quality Gates

Required before production:
- Lint + type check
- Unit + integration + e2e tests
- Container scan (no critical)
- Dependency scan (no critical)
- Smoke tests passing
- Manual approval
