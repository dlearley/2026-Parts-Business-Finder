#!/bin/bash

# Parts Finder User Profile & Preference System Setup Script

echo "🚀 Setting up Parts Finder User Profile System..."

# Check Node.js version
NODE_VERSION=$(node -v 2>/dev/null | cut -d'v' -f2 | cut -d'.' -f1)
if [ -z "$NODE_VERSION" ] || [ "$NODE_VERSION" -lt 18 ]; then
  echo "❌ Node.js 18+ is required. Please install Node.js 18 or higher."
  exit 1
fi

echo "✅ Node.js version check passed"

# Install root dependencies
echo "📦 Installing root dependencies..."
npm install

if [ $? -ne 0 ]; then
  echo "❌ Failed to install root dependencies"
  exit 1
fi

echo "✅ Root dependencies installed"

# Install backend dependencies
echo "📦 Installing backend dependencies..."
cd backend && npm install

if [ $? -ne 0 ]; then
  echo "❌ Failed to install backend dependencies"
  exit 1
fi

cd ..
echo "✅ Backend dependencies installed"

# Install frontend dependencies
echo "📦 Installing frontend dependencies..."
cd frontend && npm install

if [ $? -ne 0 ]; then
  echo "❌ Failed to install frontend dependencies"
  exit 1
fi

cd ..
echo "✅ Frontend dependencies installed"

# Install test dependencies
echo "📦 Installing test dependencies..."
cd tests && npm install

if [ $? -ne 0 ]; then
  echo "❌ Failed to install test dependencies"
  exit 1
fi

cd ..
echo "✅ Test dependencies installed"

# Create environment files
echo "📄 Setting up environment files..."

if [ ! -f .env ]; then
  cp .env.example .env
  echo "✅ Created .env from .env.example"
else
  echo "ℹ️  .env file already exists"
fi

if [ ! -f backend/.env ]; then
  cp backend/.env.example backend/.env 2>/dev/null || echo "backend/.env.example not found"
fi

if [ ! -f frontend/.env ]; then
  cp frontend/.env.example frontend/.env 2>/dev/null || echo "frontend/.env.example not found"
fi

echo "✅ Environment files set up"

# Build the project
echo "🔨 Building the project..."
npm run build

if [ $? -ne 0 ]; then
  echo "⚠️  Build failed, but you can still run in development mode"
fi

echo "✅ Setup completed successfully!"

echo ""
echo "📋 Next steps:"
echo ""
echo "1. Set up your database (PostgreSQL required)"
echo "2. Configure your .env file with database credentials"
echo "3. Run database migrations: npm run migrate"
echo "4. Start the development server: npm run dev"
echo "5. Access the application at http://localhost:5173"
echo "6. API will be available at http://localhost:3001/api/v1"
echo ""
echo "🎉 Your Parts Finder User Profile System is ready!"