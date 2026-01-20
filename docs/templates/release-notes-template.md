# Release Notes Template

## Release [VERSION] - [DATE]

### 🚀 Overview
Brief description of what's in this release.

### 📦 What's New

#### New Features
- [ ] Feature 1
- [ ] Feature 2

#### Improvements
- [ ] Improvement 1
- [ ] Improvement 2

#### Bug Fixes
- [ ] Bug fix 1
- [ ] Bug fix 2

#### Security
- [ ] Security fix 1

### 🔄 Breaking Changes
⚠️ **IMPORTANT:** This release contains breaking changes. Please review the migration guide below.

- Breaking change 1 (impact: high)
- Breaking change 2 (impact: low)

### 📋 Migration Guide

#### For Breaking Change 1
```bash
# Steps to migrate
npm install new-package
# Update configuration
```

#### For Breaking Change 2
Update your code as follows:
```typescript
// Old way
const old = something();

// New way
const new = somethingNew();
```

### 🧪 Testing
- Unit tests: ✅ Passing
- Integration tests: ✅ Passing
- E2E tests: ✅ Passing
- Performance tests: ✅ Passing
- Security scans: ✅ Clean

### 📊 Metrics
- Code coverage: [X]%
- Test execution time: [X] minutes
- Build time: [X] minutes

### 🏗️ Deployment

#### Staging
- **Status:** ✅ Deployed
- **URL:** https://staging-api.partsfinder.com
- **Deployed at:** [TIMESTAMP]

#### Production
- **Status:** 🔄 In Progress / ✅ Deployed
- **URL:** https://api.partsfinder.com
- **Deployed at:** [TIMESTAMP]
- **Deployment strategy:** Canary / Blue-Green / Rolling

### 🔄 Rollback Plan
If issues occur, rollback can be performed by:
```bash
helm rollback parts-finder-api -n production
# Or
./scripts/rollback.sh [previous-version]
```

### 📝 Known Issues
- Issue 1 (tracking in #[ISSUE-NUMBER])
- Issue 2 (tracking in #[ISSUE-NUMBER])

### 🙏 Credits
- Developer 1
- Developer 2
- Reviewer 1
- Reviewer 2

### 📚 Documentation Updates
- [ ] API documentation updated
- [ ] User documentation updated
- [ ] Developer documentation updated

### 🔗 Links
- [Changelog](./CHANGELOG.md)
- [API Documentation](https://docs.partsfinder.com)
- [Migration Guide](./docs/migration-guide.md)
- [Previous Release Notes](./release-notes/v[PREVIOUS-VERSION].md)

---

## Checklist
- [ ] All tests passing
- [ ] Code coverage above 80%
- [ ] Security scan clean
- [ ] Documentation updated
- [ ] CHANGELOG.md updated
- [ ] Release notes created
- [ ] Migration guide created (if breaking changes)
- [ ] Staging deployment successful
- [ ] E2E tests on staging passing
- [ ] Performance tests on staging passing
- [ ] Production deployment approved
- [ ] Rollback plan documented
- [ ] Team notified
- [ ] Monitoring configured
