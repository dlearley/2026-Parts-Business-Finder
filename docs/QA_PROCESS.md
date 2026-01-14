# QA Process

## Release Checklist
- [ ] All unit tests pass
- [ ] All integration tests pass
- [ ] All E2E tests pass on all browsers
- [ ] Accessibility score > 90
- [ ] No high-severity security vulnerabilities
- [ ] Performance benchmarks met
- [ ] Visual regression approved

## Bug Reporting
Use the bug report template in GitHub issues. Include:
- Steps to reproduce
- Expected vs actual behavior
- Screenshots/videos
- Environment details

## Performance Benchmarks
- LCP < 2.5s
- FID < 100ms
- CLS < 0.1
- API response time (p95) < 500ms
