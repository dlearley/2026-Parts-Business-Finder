.PHONY: help install dev build test clean docker-up docker-down db-setup seed-data

help: ## Show this help message
	@echo 'Usage: make [target]'
	@echo ''
	@echo 'Available targets:'
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) | sort | awk 'BEGIN {FS = ":.*?## "}; {printf "  \033[36m%-20s\033[0m %s\n", $$1, $$2}'

install: ## Install all dependencies
	npm install

dev: ## Start development servers
	npm run dev

build: ## Build all applications
	npm run build

test: ## Run all tests
	npm run test

test-watch: ## Run tests in watch mode
	npm run test -- --watch

test-coverage: ## Run tests with coverage
	npm run test:coverage

lint: ## Run linters
	npm run lint

typecheck: ## Run TypeScript type checking
	npm run typecheck

clean: ## Clean build artifacts and dependencies
	npm run clean
	rm -rf node_modules
	rm -rf apps/*/node_modules
	rm -rf apps/*/dist

docker-up: ## Start all services with Docker Compose
	docker-compose up -d

docker-down: ## Stop all Docker services
	docker-compose down

docker-logs: ## View Docker logs
	docker-compose logs -f

docker-build: ## Rebuild Docker images
	docker-compose build

db-setup: ## Setup databases (PostgreSQL schema)
	psql -U postgres -d analytics_dashboard -f database/schema.sql
	@echo "PostgreSQL schema created successfully"

db-seed: ## Seed demo data
	psql -U postgres -d analytics_dashboard -f scripts/seed-demo-data.sql
	@echo "Demo data seeded successfully"

db-reset: ## Reset database (drop and recreate)
	psql -U postgres -c "DROP DATABASE IF EXISTS analytics_dashboard;"
	psql -U postgres -c "CREATE DATABASE analytics_dashboard;"
	$(MAKE) db-setup
	$(MAKE) db-seed
	@echo "Database reset complete"

clickhouse-setup: ## Setup ClickHouse database
	clickhouse-client --query "CREATE DATABASE IF NOT EXISTS analytics"
	clickhouse-client --database analytics < database/clickhouse-schema.sql
	@echo "ClickHouse schema created successfully"

redis-flush: ## Flush all Redis cache
	redis-cli FLUSHALL
	@echo "Redis cache flushed"

logs: ## View application logs
	tail -f logs/combined.log

logs-error: ## View error logs
	tail -f logs/error.log

backup-db: ## Backup PostgreSQL database
	@mkdir -p backups
	pg_dump -U postgres analytics_dashboard | gzip > backups/analytics_$$(date +%Y%m%d_%H%M%S).sql.gz
	@echo "Database backup created in backups/"

restore-db: ## Restore PostgreSQL database from backup (usage: make restore-db FILE=backups/file.sql.gz)
	gunzip < $(FILE) | psql -U postgres analytics_dashboard
	@echo "Database restored from $(FILE)"

prod-build: ## Build for production
	NODE_ENV=production npm run build

prod-start: ## Start production servers
	pm2 start ecosystem.config.js

prod-stop: ## Stop production servers
	pm2 stop all

prod-restart: ## Restart production servers
	pm2 restart all

prod-logs: ## View production logs
	pm2 logs

health-check: ## Check health of all services
	@echo "Checking API health..."
	@curl -f http://localhost:3001/health || echo "API not responding"
	@echo "\nChecking PostgreSQL..."
	@pg_isready -h localhost -p 5432 || echo "PostgreSQL not responding"
	@echo "\nChecking Redis..."
	@redis-cli ping || echo "Redis not responding"
	@echo "\nChecking ClickHouse..."
	@echo "SELECT 1" | clickhouse-client || echo "ClickHouse not responding"

version: ## Show version information
	@echo "Analytics Dashboard v1.0.0"
	@echo "Node version: $$(node --version)"
	@echo "npm version: $$(npm --version)"

update-deps: ## Update all dependencies
	npm update
	cd apps/api && npm update
	cd apps/web && npm update
	@echo "Dependencies updated"

security-audit: ## Run security audit
	npm audit
	cd apps/api && npm audit
	cd apps/web && npm audit

format: ## Format code with prettier
	npm run format || echo "Install prettier first: npm install -D prettier"

docs: ## Generate API documentation
	@echo "Opening API documentation..."
	@open API.md || xdg-open API.md || echo "Please open API.md manually"
