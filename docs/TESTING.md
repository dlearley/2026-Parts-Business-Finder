# Testing Guide

## Approach
Our testing strategy follows the testing pyramid:
- **Unit Tests**: Focus on individual functions and components.
- **Integration Tests**: Focus on interactions between modules.
- **E2E Tests**: Focus on critical user journeys using real browsers.
- **Specialized Tests**: Accessibility, Security, Performance, and Visual Regression.

## Running Tests Local
```bash
# Run all unit and integration tests
npm test

# Run tests in watch mode
npm run test:watch

# Run tests with coverage
npm run test:coverage

# Run E2E tests
npm run test:e2e

# Run load tests (requires k6)
npm run test:load
```

## Writing New Tests
- Use Jest for unit/integration tests.
- Use Playwright for E2E and visual tests.
- Place tests in `/__tests__` mirroring the `app` structure.
- Use factories for test data.

## Best Practices
- Test behavior, not implementation details.
- Keep tests fast and isolated.
- Mock external dependencies.
- Ensure high coverage for critical paths.
