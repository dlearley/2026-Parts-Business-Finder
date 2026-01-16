# 2026 Parts Business Finder - Development Makefile
# Phase 0: Foundation Infrastructure

.PHONY: help install dev dev-api dev-db db-migrate db-seed db-reset test test-watch test-coverage lint format format-check type-check build clean

# Default target
help:
	@echo "2026 Parts Business Finder - Development Commands"
	@echo "=================================================="
	@echo ""
	@echo "Setup & Installation:"
	@echo "  install        - Install all dependencies with pnpm"
	@echo "  dev            - Start all services in development mode"
	@echo "  dev-api        - Start API service in development mode"
	@echo "  dev-db         - Start Docker services (PostgreSQL, Redis)"
	@echo ""
	@echo "Database Commands:"
	@echo "  db-migrate     - Run pending database migrations"
	@echo "  db-seed         - Seed development data"
	@echo "  db-reset        - Drop and recreate database"
	@echo ""
	@echo "Testing:"
	@echo "  test           - Run all tests"
	@echo "  test-watch     - Run tests in watch mode"
	@echo "  test-coverage  - Run tests with coverage report"
	@echo ""
	@echo "Code Quality:"
	@echo "  lint           - Run ESLint checks"
	@echo "  format         - Fix formatting with Prettier"
	@echo "  format-check   - Check formatting without fixing"
	@echo "  type-check     - TypeScript type checking"
	@echo ""
	@echo "Build & Clean:"
	@echo "  build          - Build all packages with Turborepo"
	@echo "  clean          - Clean build artifacts"
	@echo "  clean:all      - Clean all dependencies and build artifacts"

# Setup & Installation
install:
	@echo "🔧 Installing dependencies..."
	pnpm install

dev: dev-db
	@echo "🚀 Starting all services in development mode..."
	pnpm dev

dev-api:
	@echo "🚀 Starting API service in development mode..."
	pnpm --filter @pbf/api run dev

dev-db:
	@echo "🐳 Starting Docker services..."
	docker-compose up -d
	@echo "✅ Docker services started. Run 'make db-migrate' to setup the database."

# Database Commands
db-migrate:
	@echo "📊 Running database migrations..."
	pnpm db:migrate

db-seed:
	@echo "🌱 Seeding development data..."
	pnpm db:seed

db-reset:
	@echo "🔄 Resetting database..."
	pnpm db:reset
	@echo "✅ Database reset complete. Run 'make db-migrate db-seed' to reinitialize."

# Testing
test:
	@echo "🧪 Running all tests..."
	pnpm test

test-watch:
	@echo "👀 Running tests in watch mode..."
	pnpm test:watch

test-coverage:
	@echo "📊 Running tests with coverage..."
	pnpm test:coverage

# Code Quality
lint:
	@echo "🔍 Running ESLint checks..."
	pnpm lint

lint-fix:
	@echo "🔧 Fixing ESLint issues..."
	pnpm lint:fix

format:
	@echo "✨ Fixing code formatting..."
	pnpm format

format-check:
	@echo "🔍 Checking code formatting..."
	pnpm format:check

type-check:
	@echo "📝 Running TypeScript type checks..."
	pnpm type-check

# Build & Clean
build:
	@echo "🏗️ Building all packages..."
	pnpm build

clean:
	@echo "🧹 Cleaning build artifacts..."
	pnpm clean

clean:all:
	@echo "🧹 Cleaning all dependencies and build artifacts..."
	pnpm clean:all
	@echo "✅ Run 'make install' to reinstall dependencies."

# Development shortcuts
check: lint type-check
	@echo "✅ Code quality checks complete."

setup: install dev-db db-migrate db-seed
	@echo "🎉 Development environment setup complete!"
	@echo "Run 'make dev' to start all services."