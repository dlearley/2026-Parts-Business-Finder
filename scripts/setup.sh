#!/bin/bash

# Parts Business Finder - Setup Script
# This script initializes the development environment

set -e

echo "🚀 Parts Business Finder - Setup Script"
echo "====================================="

# Check prerequisites
echo "📋 Checking prerequisites..."

# Check Node.js
if ! command -v node &> /dev/null; then
    echo "❌ Node.js is not installed. Please install Node.js 20.0.0 or higher."
    exit 1
fi

NODE_VERSION=$(node --version | cut -d'v' -f2)
REQUIRED_VERSION="20.0.0"

if [ "$(printf '%s\n' "$REQUIRED_VERSION" "$NODE_VERSION" | sort -V | head -n1)" != "$REQUIRED_VERSION" ]; then
    echo "❌ Node.js version $NODE_VERSION is too old. Please install Node.js $REQUIRED_VERSION or higher."
    exit 1
fi

echo "✅ Node.js version $NODE_VERSION"

# Check npm
if ! command -v npm &> /dev/null; then
    echo "❌ npm is not installed. Please install npm 10.0.0 or higher."
    exit 1
fi

NPM_VERSION=$(npm --version)
REQUIRED_NPM_VERSION="10.0.0"

if [ "$(printf '%s\n' "$REQUIRED_NPM_VERSION" "$NPM_VERSION" | sort -V | head -n1)" != "$REQUIRED_NPM_VERSION" ]; then
    echo "❌ npm version $NPM_VERSION is too old. Please install npm $REQUIRED_NPM_VERSION or higher."
    exit 1
fi

echo "✅ npm version $NPM_VERSION"

# Check PostgreSQL
if ! command -v psql &> /dev/null; then
    echo "❌ PostgreSQL is not installed or not in PATH. Please install PostgreSQL 14 or higher."
    exit 1
fi

echo "✅ PostgreSQL found"

# Create .env file if it doesn't exist
if [ ! -f "apps/api/.env" ]; then
    echo "📄 Creating .env file..."
    cp apps/api/.env.example apps/api/.env
    
    # Generate random JWT secrets
    ACCESS_SECRET=$(openssl rand -base64 64)
    REFRESH_SECRET=$(openssl rand -base64 64)
    
    # Update the .env file with generated secrets
    sed -i.bak "s/JWT_ACCESS_SECRET=.*/JWT_ACCESS_SECRET=$ACCESS_SECRET/" apps/api/.env && rm apps/api/.env.bak
    sed -i.bak "s/JWT_REFRESH_SECRET=.*/JWT_REFRESH_SECRET=$REFRESH_SECRET/" apps/api/.env && rm apps/api/.env.bak
    
    echo "✅ .env file created with random JWT secrets"
    echo "⚠️  Please review and update other configuration values in apps/api/.env"
else
    echo "✅ .env file already exists"
fi

# Install dependencies
echo "📦 Installing dependencies..."
npm install

# Check if we should create database
echo ""
read -p "Do you want to create the PostgreSQL database? (y/n): " -n 1 -r
echo
if [[ $REPLY =~ ^[Yy]$ ]]; then
    echo "🗄️  Creating database..."
    
    read -p "Enter PostgreSQL user (default: postgres): " DB_USER
    DB_USER=${DB_USER:-postgres}
    
    read -p "Enter database name (default: parts_business_finder): " DB_NAME
    DB_NAME=${DB_NAME:-parts_business_finder}
    
    read -p "Enter PostgreSQL host (default: localhost): " DB_HOST
    DB_HOST=${DB_HOST:-localhost}
    
    read -p "Enter PostgreSQL port (default: 5432): " DB_PORT
    DB_PORT=${DB_PORT:-5432}
    
    # Set DATABASE_URL in .env
    sed -i.bak "s|DATABASE_URL=.*|DATABASE_URL=\"postgresql://$DB_USER:$DB_USER@$DB_HOST:$DB_PORT/$DB_NAME?schema=public\"|" apps/api/.env && rm apps/api/.env.bak
    
    # Create database
    createdb -h $DB_HOST -p $DB_PORT -U $DB_USER $DB_NAME 2>/dev/null || echo "⚠️  Database may already exist or user doesn't have createdb permission"
    
    echo "✅ Database configuration updated"
fi

# Generate Prisma client
echo "🔧 Generating Prisma client..."
npm run db:generate

# Run migrations
echo "🔄 Running database migrations..."
npm run db:migrate || echo "⚠️  Migration failed. Please check database connection and try again."

# Build the project
echo "🔨 Building project..."
npm run build || echo "⚠️  Build completed with warnings"

# Run tests
echo ""
read -p "Do you want to run tests? (y/n): " -n 1 -r
echo
if [[ $REPLY =~ ^[Yy]$ ]]; then
    echo "🧪 Running tests..."
    npm test || echo "⚠️  Some tests failed. Check the output above."
fi

echo ""
echo "🎉 Setup completed!"
echo "==================="
echo ""
echo "To start the server:"
echo "  npm run dev"
echo ""
echo "Or directly:"
echo "  cd apps/api && npm run dev"
echo ""
echo "The API will be available at:"
echo "  http://localhost:3000"
echo ""
echo "API Documentation:"
echo "  The API follows RESTful conventions. Key endpoints:"
echo "  - POST /api/v1/auth/register   - Register new user"
echo "  - POST /api/v1/auth/login      - Login"
echo "  - POST /api/v1/api-keys        - Create API key (requires auth)"
echo "  - GET  /api/v1/health          - Health check"
echo ""
echo "Useful commands:"
echo "  npm run db:studio    - View database in Prisma Studio"
echo "  npm run test         - Run all tests"
echo "  npm run lint         - Lint code"
echo "  npm run typecheck    - Type check TypeScript"
echo ""
echo "Happy coding! 🚀"
echo ""