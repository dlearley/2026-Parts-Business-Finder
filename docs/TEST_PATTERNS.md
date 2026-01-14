# Test Writing Guidelines

## Unit Test Patterns

### Service Testing
Mock dependencies using `jest.mock`.
```typescript
jest.mock('@/lib/db', () => ({
  query: jest.fn(),
}));
```

### Component Testing
Use `@testing-library/react`.
```typescript
render(<MyComponent />);
expect(screen.getByRole('button')).toBeInTheDocument();
```

## Integration Test Patterns
Test the interaction between the API layer and the service layer.
Use a mock database or a test database.

## E2E Test Patterns
Use Page Object Models (POM).
```typescript
// __tests__/e2e/pages/login-page.ts
export class LoginPage {
  constructor(private page: Page) {}
  async login(email: string, pass: string) {
    await this.page.fill('input[name="email"]', email);
    await this.page.fill('input[name="password"]', pass);
    await this.page.click('button[type="submit"]');
  }
}
```

## Mocking Strategies
- Use `msw` for mocking API responses in browser-like environments.
- Use `jest.mock` for Node.js module mocking.
- Use `jest.spyOn` for tracking function calls.
