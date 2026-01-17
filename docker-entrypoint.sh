#!/bin/sh
set -e

# ==========================================
# Docker Entry Point Script
# ==========================================
# This script handles:
# - Waiting for dependencies (database, cache)
# - Running database migrations
# - Starting the application (API or Worker)
# - Graceful shutdown handling
# ==========================================

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Logging functions
log_info() {
    echo -e "${GREEN}[INFO]${NC} $1"
}

log_warn() {
    echo -e "${YELLOW}[WARN]${NC} $1"
}

log_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# ==========================================
# Function: Wait for PostgreSQL
# ==========================================
wait_for_postgres() {
    log_info "Waiting for PostgreSQL to be ready..."
    
    local host=$(echo "$DATABASE_URL" | sed -n 's/.*@\([^:]*\):.*/\1/p')
    local port=$(echo "$DATABASE_URL" | sed -n 's/.*:\([0-9]*\)\/.*/\1/p')
    local db_name=$(echo "$DATABASE_URL" | sed -n 's/.*\/\([^?]*\).*/\1/p')
    
    # Default values if DATABASE_URL parsing fails
    host=${host:-postgres}
    port=${port:-5432}
    db_name=${db_name:-parts_finder}
    
    local max_attempts=30
    local attempt=0
    
    until PGPASSWORD="${DB_PASSWORD:-}" pg_isready -h "$host" -p "$port" -d "$db_name" > /dev/null 2>&1; do
        attempt=$((attempt + 1))
        if [ $attempt -ge $max_attempts ]; then
            log_error "PostgreSQL is not ready after ${max_attempts} attempts"
            exit 1
        fi
        log_info "PostgreSQL is unavailable - sleeping... (attempt $attempt/$max_attempts)"
        sleep 2
    done
    
    log_info "PostgreSQL is ready!"
}

# ==========================================
# Function: Wait for Redis
# ==========================================
wait_for_redis() {
    log_info "Waiting for Redis to be ready..."
    
    local host=$(echo "$REDIS_URL" | sed -n 's/redis:\/\/\([^:]*\):.*/\1/p')
    local port=$(echo "$REDIS_URL" | sed -n 's/redis:\/\/[^:]*:\([0-9]*\).*/\1/p')
    
    # Default values if REDIS_URL parsing fails
    host=${host:-redis}
    port=${port:-6379}
    
    local max_attempts=30
    local attempt=0
    
    until redis-cli -h "$host" -p "$port" ping > /dev/null 2>&1; do
        attempt=$((attempt + 1))
        if [ $attempt -ge $max_attempts ]; then
            log_error "Redis is not ready after ${max_attempts} attempts"
            exit 1
        fi
        log_info "Redis is unavailable - sleeping... (attempt $attempt/$max_attempts)"
        sleep 2
    done
    
    log_info "Redis is ready!"
}

# ==========================================
# Function: Run Database Migrations
# ==========================================
run_migrations() {
    log_info "Running database migrations..."
    
    if [ -f "node_modules/.prisma/cli.js" ]; then
        npx prisma migrate deploy || {
            log_error "Database migration failed"
            exit 1
        }
        log_info "Database migrations completed successfully!"
    elif command -v npx &> /dev/null && npx prisma migrate deploy &> /dev/null; then
        npx prisma migrate deploy || {
            log_error "Database migration failed"
            exit 1
        }
        log_info "Database migrations completed successfully!"
    else
        log_warn "Prisma not found - skipping migrations"
    fi
}

# ==========================================
# Function: Generate Prisma Client (if needed)
# ==========================================
generate_prisma_client() {
    log_info "Generating Prisma client..."
    
    if [ -f "node_modules/.prisma/cli.js" ]; then
        npx prisma generate || {
            log_error "Prisma client generation failed"
            exit 1
        }
        log_info "Prisma client generated successfully!"
    elif command -v npx &> /dev/null && npx prisma generate &> /dev/null; then
        npx prisma generate || {
            log_error "Prisma client generation failed"
            exit 1
        }
        log_info "Prisma client generated successfully!"
    else
        log_warn "Prisma not found - skipping client generation"
    fi
}

# ==========================================
# Function: Handle Graceful Shutdown
# ==========================================
handle_shutdown() {
    log_info "Received shutdown signal, gracefully stopping..."
    
    # Here you could add cleanup logic like:
    # - Closing database connections
    # - Stopping job processing
    # - Flushing logs
    
    exit 0
}

# Register signal handlers
trap handle_shutdown SIGTERM SIGINT

# ==========================================
# Main Entry Point
# ==========================================
main() {
    local command=${1:-api}
    
    log_info "Starting Parts Business Finder application..."
    log_info "Command: $command"
    log_info "Environment: ${NODE_ENV:-development}"
    
    # Wait for dependencies
    case "$command" in
        api|worker|migrate)
            wait_for_postgres
            wait_for_redis
            ;;
        *)
            log_warn "Unknown command: $command - skipping dependency checks"
            ;;
    esac
    
    # Generate Prisma client
    generate_prisma_client
    
    # Execute command-specific logic
    case "$command" in
        api)
            log_info "Running migrations..."
            run_migrations
            log_info "Starting API server..."
            exec node dist/index.js
            ;;
        
        worker)
            log_info "Running migrations..."
            run_migrations
            log_info "Starting background worker..."
            exec node dist/worker/index.js
            ;;
        
        migrate)
            log_info "Running migrations only..."
            run_migrations
            log_info "Migrations completed successfully!"
            exit 0
            ;;
        
        shell)
            log_info "Starting shell..."
            exec /bin/sh
            ;;
        
        *)
            log_error "Unknown command: $command"
            log_info "Available commands: api, worker, migrate, shell"
            exit 1
            ;;
    esac
}

# Run main function
main "$@"
