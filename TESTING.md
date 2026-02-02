# Testing Guide

## Testing Strategy

The Analytics Dashboard uses a multi-layered testing approach:

1. **Unit Tests** - Test individual functions and services in isolation
2. **Integration Tests** - Test API endpoints with database interactions
3. **End-to-End Tests** - Test complete user workflows in browser
4. **Performance Tests** - Test query performance and load handling

## Tech Stack

- **Test Runner**: Vitest
- **Assertions**: Vitest built-in
- **Mocking**: Vitest mocks
- **E2E**: Playwright (optional)
- **Load Testing**: k6 (optional)

## Running Tests

### All Tests
```bash
npm run test
```

### Watch Mode
```bash
npm run test:watch
```

### Coverage
```bash
npm run test:coverage
```

### Specific Suite
```bash
npm run test -- dashboardService
```

## Unit Tests

### Service Layer Tests

**Location**: `apps/api/src/services/*.test.ts`

Example test structure:

```typescript
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { dashboardService } from './dashboardService';

describe('DashboardService', () => {
  beforeEach(() => {
    // Setup
  });

  describe('list', () => {
    it('should return all dashboards for user', async () => {
      // Arrange
      const userId = 'user-1';
      
      // Act
      const result = await dashboardService.list(userId);
      
      // Assert
      expect(result).toBeInstanceOf(Array);
    });
  });
});
```

### Coverage Goals

- **Services**: > 80% coverage
- **Routes**: > 70% coverage
- **Utilities**: > 90% coverage

## Integration Tests

### API Endpoint Tests

**Location**: `apps/api/src/routes/*.test.ts`

Example:

```typescript
import { describe, it, expect } from 'vitest';
import request from 'supertest';
import app from '../index';

describe('Dashboard API', () => {
  it('GET /api/v1/dashboards should return dashboards', async () => {
    const response = await request(app)
      .get('/api/v1/dashboards')
      .set('Authorization', 'Bearer test-token')
      .expect(200);

    expect(response.body.status).toBe('success');
    expect(response.body.data).toBeInstanceOf(Array);
  });

  it('POST /api/v1/dashboards should create dashboard', async () => {
    const dashboard = {
      name: 'Test Dashboard',
      dashboard_type: 'executive',
    };

    const response = await request(app)
      .post('/api/v1/dashboards')
      .set('Authorization', 'Bearer test-token')
      .send(dashboard)
      .expect(201);

    expect(response.body.data.id).toBeDefined();
    expect(response.body.data.name).toBe(dashboard.name);
  });
});
```

### Database Tests

Use test database for integration tests:

```typescript
beforeAll(async () => {
  // Set up test database
  process.env.POSTGRES_DB = 'analytics_dashboard_test';
  await db.query('CREATE TABLE IF NOT EXISTS ...');
});

afterAll(async () => {
  // Clean up
  await db.query('DROP TABLE ...');
  await db.close();
});
```

## Mocking

### Database Mocking

```typescript
import { vi } from 'vitest';
import { db } from '../db/postgres';

vi.mock('../db/postgres', () => ({
  db: {
    query: vi.fn(),
    transaction: vi.fn(),
  },
}));

// In test
vi.mocked(db.query).mockResolvedValue({ rows: [...] });
```

### Redis Mocking

```typescript
import { redis } from '../db/redis';

vi.mock('../db/redis', () => ({
  redis: {
    get: vi.fn(),
    set: vi.fn(),
    del: vi.fn(),
  },
}));
```

### ClickHouse Mocking

```typescript
import { clickhouse } from '../db/clickhouse';

vi.mock('../db/clickhouse', () => ({
  clickhouse: {
    query: vi.fn(),
    insert: vi.fn(),
  },
}));
```

## Frontend Tests

### Component Tests

**Location**: `apps/web/src/components/**/*.test.tsx`

```typescript
import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import { KPICard } from './KPICard';

describe('KPICard', () => {
  it('should render title and value', () => {
    render(<KPICard title="Revenue" value={10000} unit="USD" />);
    
    expect(screen.getByText('Revenue')).toBeInTheDocument();
    expect(screen.getByText('10,000')).toBeInTheDocument();
    expect(screen.getByText('USD')).toBeInTheDocument();
  });

  it('should show loading state', () => {
    render(<KPICard title="Revenue" value={0} loading />);
    
    expect(screen.queryByText('Revenue')).not.toBeInTheDocument();
  });
});
```

### Service Tests

```typescript
import { describe, it, expect, vi } from 'vitest';
import { dashboardService } from '../services/dashboardService';
import { api } from '../services/api';

vi.mock('../services/api');

describe('dashboardService', () => {
  it('should fetch dashboards', async () => {
    const mockDashboards = [{ id: '1', name: 'Test' }];
    vi.mocked(api.get).mockResolvedValue({ data: mockDashboards });

    const result = await dashboardService.list();

    expect(result).toEqual(mockDashboards);
    expect(api.get).toHaveBeenCalledWith('/dashboards');
  });
});
```

## E2E Tests (Optional)

### Playwright Setup

```bash
npm install -D @playwright/test
npx playwright install
```

### Example E2E Test

```typescript
import { test, expect } from '@playwright/test';

test('dashboard workflow', async ({ page }) => {
  // Login
  await page.goto('http://localhost:3000');
  await page.fill('[name=email]', 'test@example.com');
  await page.fill('[name=password]', 'password');
  await page.click('button[type=submit]');

  // Navigate to dashboards
  await page.click('text=Dashboards');
  await expect(page).toHaveURL('/dashboards');

  // View dashboard
  await page.click('text=Executive Dashboard');
  await expect(page).toHaveURL(/\/dashboards\/[a-z0-9-]+/);

  // Check KPI cards loaded
  await expect(page.locator('text=Total Revenue')).toBeVisible();
  await expect(page.locator('text=Total Orders')).toBeVisible();
});
```

## Performance Tests

### Query Performance Tests

```typescript
import { describe, it, expect } from 'vitest';
import { metricsService } from './metricsService';

describe('MetricsService Performance', () => {
  it('should return results within 500ms', async () => {
    const start = Date.now();
    
    await metricsService.getMetric('total_revenue', {
      start_date: new Date('2024-01-01'),
      end_date: new Date('2024-01-31'),
      granularity: 'daily',
    });
    
    const duration = Date.now() - start;
    expect(duration).toBeLessThan(500);
  });
});
```

### Load Testing with k6

```javascript
// load-test.js
import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  vus: 10, // 10 virtual users
  duration: '30s',
};

export default function () {
  const res = http.get('http://localhost:3001/api/v1/dashboards', {
    headers: { 'Authorization': 'Bearer test-token' },
  });
  
  check(res, {
    'status is 200': (r) => r.status === 200,
    'response time < 500ms': (r) => r.timings.duration < 500,
  });
  
  sleep(1);
}
```

Run with:
```bash
k6 run load-test.js
```

## Test Data

### Seed Data Script

```typescript
// scripts/seed-test-data.ts
import { db } from '../src/db/postgres';
import { clickhouse } from '../src/db/clickhouse';

async function seedTestData() {
  // Seed dashboards
  await db.query(`
    INSERT INTO dashboards (name, dashboard_type, owner_id, config)
    VALUES 
      ('Test Executive Dashboard', 'executive', 'test-user', '{}'),
      ('Test Parts Dashboard', 'parts', 'test-user', '{}')
  `);

  // Seed analytics events
  await clickhouse.insert('events', [
    { timestamp: new Date(), event_type: 'search', user_id: 'user-1', part_id: 'part-1' },
    { timestamp: new Date(), event_type: 'order', user_id: 'user-1', part_id: 'part-1', order_value: 100 },
  ]);

  console.log('Test data seeded successfully');
}

seedTestData();
```

Run with:
```bash
npm run seed:test
```

## Continuous Integration

### GitHub Actions Workflow

```yaml
# .github/workflows/test.yml
name: Tests

on: [push, pull_request]

jobs:
  test:
    runs-on: ubuntu-latest
    
    services:
      postgres:
        image: postgres:14
        env:
          POSTGRES_PASSWORD: postgres
        options: >-
          --health-cmd pg_isready
          --health-interval 10s
          --health-timeout 5s
          --health-retries 5
      
      redis:
        image: redis:7
        options: >-
          --health-cmd "redis-cli ping"
          --health-interval 10s
          --health-timeout 5s
          --health-retries 5
    
    steps:
      - uses: actions/checkout@v3
      
      - name: Setup Node.js
        uses: actions/setup-node@v3
        with:
          node-version: 18
      
      - name: Install dependencies
        run: npm install
      
      - name: Run tests
        run: npm run test
        env:
          POSTGRES_HOST: localhost
          REDIS_HOST: localhost
      
      - name: Upload coverage
        uses: codecov/codecov-action@v3
```

## Test Coverage Reports

### Viewing Coverage

```bash
npm run test:coverage
open coverage/index.html
```

### Coverage Thresholds

Configure in `vitest.config.ts`:

```typescript
export default defineConfig({
  test: {
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      lines: 80,
      functions: 80,
      branches: 70,
      statements: 80,
    },
  },
});
```

## Best Practices

### 1. Test Naming
```typescript
// Good
it('should return 404 when dashboard not found')

// Bad
it('test dashboard')
```

### 2. Arrange-Act-Assert Pattern
```typescript
it('should create dashboard', async () => {
  // Arrange
  const input = { name: 'Test', dashboard_type: 'executive' };
  
  // Act
  const result = await dashboardService.create(input);
  
  // Assert
  expect(result.id).toBeDefined();
  expect(result.name).toBe(input.name);
});
```

### 3. Test Isolation
- Each test should be independent
- Don't rely on test execution order
- Clean up after tests

### 4. Mock External Dependencies
- Mock database calls
- Mock HTTP requests
- Mock time-dependent code

### 5. Test Edge Cases
```typescript
it('should handle empty date range', async () => {
  await expect(
    metricsService.getMetric('revenue', {
      start_date: new Date('2024-01-01'),
      end_date: new Date('2024-01-01'),
      granularity: 'daily',
    })
  ).resolves.toEqual([]);
});
```

## Debugging Tests

### Run Single Test
```bash
npm run test -- -t "should create dashboard"
```

### Debug in VS Code

Add to `.vscode/launch.json`:

```json
{
  "type": "node",
  "request": "launch",
  "name": "Debug Tests",
  "runtimeExecutable": "npm",
  "runtimeArgs": ["run", "test:debug"],
  "console": "integratedTerminal"
}
```

### Verbose Output
```bash
npm run test -- --reporter=verbose
```

## Test Maintenance

### Regular Tasks

1. **Update snapshots**: `npm run test -- -u`
2. **Review flaky tests**: Investigate intermittent failures
3. **Remove obsolete tests**: Delete tests for removed features
4. **Update mocks**: Keep mocks in sync with actual implementations

### Code Review Checklist

- [ ] New features have tests
- [ ] Tests are independent
- [ ] Mocks are appropriate
- [ ] Edge cases covered
- [ ] Tests pass locally
- [ ] Coverage maintained/improved

## Resources

- [Vitest Documentation](https://vitest.dev/)
- [Testing Library](https://testing-library.com/)
- [Playwright](https://playwright.dev/)
- [k6 Load Testing](https://k6.io/)

## Support

For testing questions or issues, contact the QA team or refer to internal testing guidelines.
