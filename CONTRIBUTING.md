# Contributing to Analytics Dashboard

Thank you for your interest in contributing to the Analytics Dashboard project! This document provides guidelines and instructions for contributing.

## Table of Contents

- [Code of Conduct](#code-of-conduct)
- [Getting Started](#getting-started)
- [Development Workflow](#development-workflow)
- [Coding Standards](#coding-standards)
- [Testing Requirements](#testing-requirements)
- [Pull Request Process](#pull-request-process)
- [Release Process](#release-process)

## Code of Conduct

### Our Standards

- Be respectful and inclusive
- Welcome constructive feedback
- Focus on what is best for the project
- Show empathy towards other contributors

### Unacceptable Behavior

- Harassment or discriminatory language
- Trolling or insulting comments
- Public or private harassment
- Publishing others' private information

## Getting Started

### Prerequisites

- Node.js 18 or higher
- PostgreSQL 14 or higher
- ClickHouse 23 or higher
- Redis 7 or higher
- Git

### Setup Development Environment

1. Fork the repository
2. Clone your fork:
   ```bash
   git clone https://github.com/your-username/auto-parts-analytics.git
   cd auto-parts-analytics
   ```

3. Install dependencies:
   ```bash
   npm install
   ```

4. Set up databases:
   ```bash
   make db-setup
   make clickhouse-setup
   ```

5. Copy environment files:
   ```bash
   cp apps/api/.env.example apps/api/.env
   # Edit .env with your local settings
   ```

6. Start development servers:
   ```bash
   npm run dev
   ```

7. Verify setup:
   ```bash
   make health-check
   ```

## Development Workflow

### Branch Naming Convention

- `feature/description` - New features
- `fix/description` - Bug fixes
- `docs/description` - Documentation changes
- `refactor/description` - Code refactoring
- `test/description` - Test additions/changes
- `chore/description` - Build/tooling changes

Example: `feature/add-pie-chart-widget`

### Commit Message Format

Follow the [Conventional Commits](https://www.conventionalcommits.org/) specification:

```
<type>(<scope>): <description>

[optional body]

[optional footer]
```

Types:
- `feat` - New feature
- `fix` - Bug fix
- `docs` - Documentation changes
- `style` - Code style changes (formatting, semicolons, etc.)
- `refactor` - Code refactoring
- `test` - Adding or updating tests
- `chore` - Build process or auxiliary tool changes

Examples:
```
feat(dashboard): add pie chart widget component

fix(api): resolve caching issue with metrics endpoint

docs(readme): update installation instructions

test(dashboard): add unit tests for KPI card component
```

### Development Process

1. **Create a branch**:
   ```bash
   git checkout -b feature/your-feature-name
   ```

2. **Make your changes**:
   - Write code following our [coding standards](#coding-standards)
   - Add tests for new functionality
   - Update documentation as needed

3. **Test your changes**:
   ```bash
   npm run test
   npm run lint
   npm run typecheck
   ```

4. **Commit your changes**:
   ```bash
   git add .
   git commit -m "feat: add amazing feature"
   ```

5. **Push to your fork**:
   ```bash
   git push origin feature/your-feature-name
   ```

6. **Create a Pull Request**

## Coding Standards

### TypeScript

- Use TypeScript for all new code
- Avoid `any` type; use proper types or `unknown`
- Use interfaces for object shapes
- Use type aliases for unions/intersections
- Enable strict mode in tsconfig.json

Example:
```typescript
// Good
interface User {
  id: string;
  name: string;
  email: string;
}

function getUser(id: string): Promise<User> {
  // implementation
}

// Bad
function getUser(id: any): any {
  // implementation
}
```

### Code Style

- Use 2 spaces for indentation
- Use single quotes for strings
- Add semicolons at end of statements
- Use trailing commas in objects/arrays
- Maximum line length: 100 characters

Example:
```typescript
const config = {
  name: 'Dashboard',
  widgets: [
    { type: 'kpi', title: 'Revenue' },
    { type: 'chart', title: 'Orders' },
  ],
};
```

### Naming Conventions

- **Variables/Functions**: camelCase
- **Classes/Interfaces**: PascalCase
- **Constants**: UPPER_SNAKE_CASE
- **Files**: kebab-case (e.g., `dashboard-service.ts`)
- **Components**: PascalCase (e.g., `KPICard.tsx`)

```typescript
// Variables and functions
const userName = 'John';
function getUserById(id: string) { }

// Classes and interfaces
class DashboardService { }
interface UserPreferences { }

// Constants
const MAX_RETRY_ATTEMPTS = 3;
const API_BASE_URL = 'https://api.example.com';
```

### Comments

- Use comments to explain "why", not "what"
- Document complex algorithms
- Add JSDoc comments for public APIs

```typescript
// Good
// Retry failed requests up to 3 times to handle transient network issues
const MAX_RETRY_ATTEMPTS = 3;

// Bad
// Set max retry attempts to 3
const MAX_RETRY_ATTEMPTS = 3;
```

### Error Handling

- Always handle errors appropriately
- Use custom error classes when needed
- Log errors with context

```typescript
try {
  const data = await fetchData();
  return processData(data);
} catch (error) {
  logger.error('Failed to process data', { error, userId });
  throw new AppError('Data processing failed', 500);
}
```

## Testing Requirements

### Test Coverage

- Minimum 70% overall coverage
- 80% coverage for services
- 70% coverage for routes
- 90% coverage for utilities

### Writing Tests

**Unit Tests**:
```typescript
describe('DashboardService', () => {
  describe('create', () => {
    it('should create a dashboard with valid input', async () => {
      const input = { name: 'Test', dashboard_type: 'executive' };
      const result = await dashboardService.create(input);
      expect(result.id).toBeDefined();
    });

    it('should throw error with invalid input', async () => {
      const input = { name: '', dashboard_type: 'invalid' };
      await expect(dashboardService.create(input)).rejects.toThrow();
    });
  });
});
```

**Integration Tests**:
```typescript
describe('Dashboard API', () => {
  it('should create dashboard via API', async () => {
    const response = await request(app)
      .post('/api/v1/dashboards')
      .set('Authorization', 'Bearer token')
      .send({ name: 'Test', dashboard_type: 'executive' })
      .expect(201);

    expect(response.body.data.id).toBeDefined();
  });
});
```

### Running Tests

```bash
# All tests
npm run test

# Watch mode
npm run test:watch

# Coverage
npm run test:coverage

# Specific file
npm run test -- dashboard-service
```

## Pull Request Process

### Before Submitting

1. **Rebase on main**:
   ```bash
   git fetch upstream
   git rebase upstream/main
   ```

2. **Run all checks**:
   ```bash
   npm run test
   npm run lint
   npm run typecheck
   npm run build
   ```

3. **Update documentation**:
   - Update README.md if needed
   - Update API.md for API changes
   - Add/update comments in code

4. **Update CHANGELOG.md**:
   ```markdown
   ### Added
   - New pie chart widget component
   
   ### Changed
   - Improved dashboard load performance
   
   ### Fixed
   - Fixed caching issue with metrics
   ```

### PR Description Template

```markdown
## Description
Brief description of changes

## Type of Change
- [ ] Bug fix
- [ ] New feature
- [ ] Breaking change
- [ ] Documentation update

## Changes Made
- List specific changes
- Include file names when relevant

## Testing
- [ ] Unit tests added/updated
- [ ] Integration tests added/updated
- [ ] Manual testing performed

## Screenshots (if applicable)
Include screenshots for UI changes

## Checklist
- [ ] Code follows style guidelines
- [ ] Self-review completed
- [ ] Comments added for complex code
- [ ] Documentation updated
- [ ] Tests pass locally
- [ ] No new warnings
```

### Review Process

1. **Automated Checks**:
   - Tests must pass
   - Linting must pass
   - Build must succeed
   - Coverage must meet minimum

2. **Code Review**:
   - At least 1 approval required
   - Address all comments
   - Resolve all conversations

3. **Merge**:
   - Squash commits for clean history
   - Delete branch after merge

## Release Process

### Version Numbering

Follow [Semantic Versioning](https://semver.org/):
- **MAJOR**: Breaking changes
- **MINOR**: New features, backward compatible
- **PATCH**: Bug fixes, backward compatible

### Release Steps

1. **Update version**:
   ```bash
   npm version [major|minor|patch]
   ```

2. **Update CHANGELOG.md**:
   - Move items from Unreleased to new version
   - Add release date
   - Add version comparison link

3. **Create release branch**:
   ```bash
   git checkout -b release/v1.2.0
   ```

4. **Run full test suite**:
   ```bash
   npm run test
   npm run build
   ```

5. **Create PR to main**:
   - Title: "Release v1.2.0"
   - Description: Copy CHANGELOG entries

6. **After merge, create tag**:
   ```bash
   git tag -a v1.2.0 -m "Release v1.2.0"
   git push origin v1.2.0
   ```

7. **Deploy to production**:
   - Follow deployment guide
   - Monitor for issues

8. **Create GitHub release**:
   - Use tag v1.2.0
   - Copy CHANGELOG entries
   - Attach build artifacts

## Project Structure

```
apps/
├── api/              # Backend Express API
│   ├── src/
│   │   ├── routes/   # API endpoints
│   │   ├── services/ # Business logic
│   │   ├── db/       # Database clients
│   │   └── middleware/
│   └── package.json
└── web/              # Frontend React app
    ├── src/
    │   ├── pages/    # Page components
    │   ├── components/ # Reusable components
    │   └── services/ # API clients
    └── package.json
```

## Resources

- [Architecture Documentation](ARCHITECTURE.md)
- [API Reference](API.md)
- [Testing Guide](TESTING.md)
- [Deployment Guide](DEPLOYMENT.md)

## Questions?

- Create an issue for bugs/features
- Join team Slack: #analytics-dashboard
- Email: dev-team@autoparts.com

## License

By contributing, you agree that your contributions will be licensed under the project's license.
