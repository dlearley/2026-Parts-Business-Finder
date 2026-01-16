# Contributing to 2026 Parts Business Finder

Thank you for your interest in contributing to the 2026 Parts Business Finder project! This document provides guidelines and information for contributors.

## 📋 Table of Contents

- [Code of Conduct](#code-of-conduct)
- [Getting Started](#getting-started)
- [Development Workflow](#development-workflow)
- [Coding Guidelines](#coding-guidelines)
- [Testing Requirements](#testing-requirements)
- [Commit Guidelines](#commit-guidelines)
- [Pull Request Process](#pull-request-process)
- [Documentation](#documentation)

## 🤝 Code of Conduct

By participating in this project, you agree to abide by our Code of Conduct. Please read it before contributing.

## 🚀 Getting Started

### Prerequisites

- Node.js 20.10+
- pnpm 8.0+
- Docker & Docker Compose
- PostgreSQL (via Docker)
- Git

### Setup Development Environment

1. **Fork and clone the repository:**
   ```bash
   git clone https://github.com/your-username/2026-parts-business-finder.git
   cd 2026-parts-business-finder
   ```

2. **Install dependencies:**
   ```bash
   make install
   ```

3. **Set up environment:**
   ```bash
   cp .env.example .env
   # Edit .env with your configuration
   ```

4. **Start development services:**
   ```bash
   make setup
   ```

5. **Verify setup:**
   ```bash
   make dev
   ```

## 🔄 Development Workflow

### Branch Strategy

- `main` - Production-ready code
- `develop` - Integration branch for features
- `feature/*` - Feature development branches
- `hotfix/*` - Urgent fixes for production
- `chore/*` - Maintenance and infrastructure

### Feature Development Process

1. **Create feature branch:**
   ```bash
   git checkout develop
   git pull origin develop
   git checkout -b feature/your-feature-name
   ```

2. **Develop your feature:**
   - Write code following our guidelines
   - Write tests for new functionality
   - Update documentation as needed

3. **Test your changes:**
   ```bash
   make check  # lint + type-check
   make test   # run tests
   make dev    # test locally
   ```

4. **Commit changes:**
   ```bash
   git add .
   git commit -m "feat(auth): add user registration endpoint"
   ```

5. **Push and create PR:**
   ```bash
   git push origin feature/your-feature-name
   ```

## 📝 Coding Guidelines

### TypeScript Standards

- **Use strict TypeScript** - No implicit `any` types
- **Prefer interfaces over types** for object shapes
- **Use proper type annotations** - Avoid `any`, `unknown` where possible
- **Leverage generics** for reusable components

### Code Style

- **ESLint + Prettier** are configured and enforced via pre-commit hooks
- **2-space indentation**
- **Single quotes** for strings
- **Semicolons** required
- **Meaningful variable names** - avoid abbreviations

### File Organization

```
src/
├── routes/          # API route handlers
├── middleware/      # Express middleware
├── utils/           # Utility functions
├── config/          # Configuration
├── types/           # Local type definitions
└── index.ts        # Entry point
```

### Database Guidelines

- **Use Prisma migrations** for schema changes
- **Write seed data** for development
- **Index frequently queried fields**
- **Use transactions** for complex operations
- **Follow naming conventions** (snake_case for DB, camelCase for TS)

## 🧪 Testing Requirements

### Testing Strategy

- **Unit tests** for utility functions and business logic
- **Integration tests** for API endpoints
- **Database tests** with test containers
- **Mock external dependencies**

### Running Tests

```bash
# All tests
make test

# Watch mode
make test-watch

# With coverage
make test-coverage

# Specific package
pnpm --filter @pbf/api test
```

### Writing Tests

- Place test files alongside source files with `.test.ts` extension
- Use descriptive test names that explain the scenario
- Follow AAA pattern (Arrange, Act, Assert)
- Mock external dependencies appropriately

Example:
```typescript
describe('UserService', () => {
  describe('createUser', () => {
    it('should create user with valid data', async () => {
      // Arrange
      const userData = { email: 'test@example.com', password: 'password123' };
      
      // Act
      const result = await userService.createUser(userData);
      
      // Assert
      expect(result.email).toBe(userData.email);
    });
  });
});
```

## 📋 Commit Guidelines

We follow **Conventional Commits** specification:

```
<type>[optional scope]: <description>

[optional body]

[optional footer(s)]
```

### Commit Types

- **feat**: A new feature
- **fix**: A bug fix
- **docs**: Documentation only changes
- **style**: Changes that do not affect the meaning of the code
- **refactor**: A code change that neither fixes a bug nor adds a feature
- **perf**: A code change that improves performance
- **test**: Adding missing tests or correcting existing tests
- **build**: Changes that affect the build system or external dependencies
- **ci**: Changes to our CI configuration files and scripts
- **chore**: Other changes that don't modify src or test files
- **revert**: Reverts a previous commit
- **init**: Initial setup (Phase 0)
- **phase**: Phase-related changes

### Examples

```bash
feat(auth): add user registration endpoint
fix(api): resolve authentication timeout issue
docs(readme): update installation instructions
style(api): format code according to prettier rules
refactor(database): optimize user query performance
test(auth): add unit tests for login functionality
build(deps): upgrade express to version 4.18.2
ci(github): add workflow for security scanning
chore: update dependencies
```

### Commit Message Hooks

Pre-commit hooks will validate your commit messages. Make sure they follow the conventional format.

## 🔀 Pull Request Process

### Before Submitting

1. **Update your branch:**
   ```bash
   git checkout develop
   git pull origin develop
   git checkout your-feature-branch
   git rebase develop
   ```

2. **Run all checks:**
   ```bash
   make check     # lint + type-check
   make test      # run all tests
   make dev       # test locally
   ```

3. **Update documentation** if you've changed APIs or added features

### PR Requirements

- ✅ **Descriptive title** following conventional commits
- ✅ **Detailed description** explaining what and why
- ✅ **Tests added/updated** for new functionality
- ✅ **Documentation updated** if needed
- ✅ **No merge conflicts** with target branch
- ✅ **All CI checks passing**

### PR Template

```markdown
## Description
Brief description of changes

## Type of Change
- [ ] Bug fix (non-breaking change which fixes an issue)
- [ ] New feature (non-breaking change which adds functionality)
- [ ] Breaking change (fix or feature that would cause existing functionality to not work as expected)
- [ ] This change requires a documentation update

## Testing
- [ ] Unit tests added/updated
- [ ] Integration tests added/updated
- [ ] Manual testing completed

## Checklist
- [ ] My code follows the style guidelines
- [ ] I have performed a self-review of my own code
- [ ] I have commented my code, particularly in hard-to-understand areas
- [ ] I have made corresponding changes to the documentation
- [ ] My changes generate no new warnings
- [ ] I have added tests that prove my fix is effective or that my feature works
- [ ] New and existing unit tests pass locally with my changes
```

### Review Process

1. **Automated checks** must pass (CI/CD pipeline)
2. **Code review** by at least one maintainer
3. **Address feedback** and update your PR
4. **Squash and merge** when approved

## 📚 Documentation

### What to Document

- **API endpoints** - Update API docs when adding/modifying endpoints
- **Database changes** - Update schema documentation
- **Configuration** - Document new environment variables
- **Breaking changes** - Update migration guides

### Documentation Standards

- **Keep it up to date** with code changes
- **Use clear examples** with expected inputs/outputs
- **Link related concepts** for better navigation
- **Include troubleshooting** for common issues

### Running Documentation Locally

```bash
# If using docs generation tools
npm run docs:dev

# Or view markdown files directly
open docs/ARCHITECTURE.md
```

## 🚀 Performance Guidelines

- **Optimize database queries** - Use proper indexes and joins
- **Implement caching** where appropriate (Redis)
- **Use pagination** for large data sets
- **Avoid N+1 queries** in ORM operations
- **Monitor performance** in development

## 🔒 Security Guidelines

- **Never commit secrets** - Use environment variables
- **Validate all inputs** - Use express-validator
- **Use parameterized queries** - Prisma handles this automatically
- **Implement proper authentication** - JWT with refresh tokens
- **Rate limit API endpoints** - Already configured
- **Sanitize user inputs** - Prevent XSS attacks

## 📊 Monitoring & Debugging

- **Use structured logging** with Winston
- **Implement health checks** for all services
- **Monitor database performance** with query logs
- **Use proper error handling** with meaningful messages
- **Set up alerting** for production issues

## ❓ Getting Help

- **Check existing documentation** in `docs/` folder
- **Search existing issues** on GitHub
- **Create detailed issue reports** with:
  - Environment details
  - Steps to reproduce
  - Expected vs actual behavior
  - Error messages/logs

## 🎯 Recognition

Contributors will be recognized in:
- **README.md** contributors section
- **Release notes** for significant contributions
- **GitHub contributors** page

## 📄 License

By contributing, you agree that your contributions will be licensed under the MIT License.

---

**Thank you for contributing to 2026 Parts Business Finder!** 🚀