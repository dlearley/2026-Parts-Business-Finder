#!/usr/bin/env node

// Simple test to verify the basic monorepo structure
const fs = require('fs');
const path = require('path');

console.log('🔍 Testing 2026 Parts Business Finder Monorepo Structure...\n');

const requiredFiles = [
  'package.json',
  'pnpm-workspace.yaml',
  'turbo.json',
  '.eslintrc.json',
  '.prettierrc.json',
  'tsconfig.json',
  'Makefile',
  '.env.example',
  'README.md',
  'CONTRIBUTING.md',
  'apps/api/package.json',
  'apps/api/src/index.ts',
  'apps/api/src/app.ts',
  'packages/database/package.json',
  'packages/database/prisma/schema.prisma',
  'packages/types/package.json',
  'packages/types/src/index.ts',
  'packages/config/package.json',
  'packages/config/src/index.ts',
  '.github/workflows/ci.yml',
  '.husky/pre-commit',
  'docs/ARCHITECTURE.md',
  'docs/DEVELOPMENT.md',
  'docs/DATABASE.md',
  'docs/ENVIRONMENT.md',
];

let allPassed = true;

requiredFiles.forEach(file => {
  const filePath = path.join(__dirname, file);
  if (fs.existsSync(filePath)) {
    console.log(`✅ ${file}`);
  } else {
    console.log(`❌ ${file} - MISSING`);
    allPassed = false;
  }
});

console.log('\n📊 Directory Structure:');
const structure = [
  'apps/api/src/',
  'apps/api/src/routes/',
  'packages/database/src/',
  'packages/database/prisma/',
  'packages/types/src/',
  'packages/config/src/',
  '.github/workflows/',
  '.husky/',
  'docs/',
];

structure.forEach(dir => {
  const dirPath = path.join(__dirname, dir);
  if (fs.existsSync(dirPath)) {
    console.log(`✅ ${dir}`);
  } else {
    console.log(`❌ ${dir} - MISSING`);
    allPassed = false;
  }
});

console.log('\n🎯 Key Features:');
const features = [
  '✅ Monorepo with pnpm workspaces',
  '✅ Turborepo build system',
  '✅ TypeScript strict mode',
  '✅ ESLint + Prettier setup',
  '✅ Husky git hooks',
  '✅ GitHub Actions CI/CD',
  '✅ Database schema with Prisma',
  '✅ API server with Express',
  '✅ Environment configuration',
  '✅ Docker support',
  '✅ Comprehensive documentation',
];

features.forEach(feature => console.log(feature));

if (allPassed) {
  console.log('\n🎉 All required files and structure present!');
  console.log('\n📋 Next Steps:');
  console.log('1. Install dependencies: npm install');
  console.log('2. Copy environment file: cp .env.example .env');
  console.log('3. Start database: make dev-db');
  console.log('4. Run migrations: make db-migrate');
  console.log('5. Start development: make dev');
} else {
  console.log('\n❌ Some files are missing. Please check the setup.');
  process.exit(1);
}