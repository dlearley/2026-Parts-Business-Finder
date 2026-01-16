#!/usr/bin/env node

// Phase 0 Infrastructure Setup Verification Script
const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

console.log('🎯 2026 Parts Business Finder - Phase 0 Infrastructure Verification\n');

let allTestsPassed = true;

// Test 1: Package.json validation
console.log('📦 Testing Package Configuration...');
try {
  const packageJson = JSON.parse(fs.readFileSync('package.json', 'utf8'));
  
  // Check required scripts
  const requiredScripts = ['dev', 'build', 'test', 'lint', 'type-check', 'format'];
  const missingScripts = requiredScripts.filter(script => !packageJson.scripts[script]);
  
  if (missingScripts.length === 0) {
    console.log('✅ All required npm scripts present');
  } else {
    console.log(`❌ Missing scripts: ${missingScripts.join(', ')}`);
    allTestsPassed = false;
  }
  
  // Check pnpm workspace
  if (packageJson.packageManager === 'pnpm@8.0.0') {
    console.log('✅ pnpm workspace configuration correct');
  } else {
    console.log('❌ pnpm workspace configuration incorrect');
    allTestsPassed = false;
  }
} catch (error) {
  console.log('❌ Error reading package.json:', error.message);
  allTestsPassed = false;
}

// Test 2: TypeScript configuration
console.log('\n📝 Testing TypeScript Configuration...');
try {
  const tsConfig = JSON.parse(fs.readFileSync('tsconfig.json', 'utf8'));
  
  // Check strict mode
  if (tsConfig.compilerOptions.strict === true) {
    console.log('✅ TypeScript strict mode enabled');
  } else {
    console.log('❌ TypeScript strict mode not enabled');
    allTestsPassed = false;
  }
  
  // Check path aliases
  if (tsConfig.compilerOptions.paths && tsConfig.compilerOptions.paths['@pbf/*']) {
    console.log('✅ Path aliases configured');
  } else {
    console.log('❌ Path aliases not configured');
    allTestsPassed = false;
  }
} catch (error) {
  console.log('❌ Error reading tsconfig.json:', error.message);
  allTestsPassed = false;
}

// Test 3: Monorepo structure
console.log('\n🏗️ Testing Monorepo Structure...');
const workspaceFiles = [
  'apps/api/package.json',
  'packages/database/package.json',
  'packages/types/package.json',
  'packages/config/package.json'
];

workspaceFiles.forEach(file => {
  if (fs.existsSync(file)) {
    console.log(`✅ ${file}`);
  } else {
    console.log(`❌ ${file} - MISSING`);
    allTestsPassed = false;
  }
});

// Test 4: Database schema
console.log('\n🗄️ Testing Database Schema...');
try {
  const schemaFile = 'packages/database/prisma/schema.prisma';
  if (fs.existsSync(schemaFile)) {
    const schema = fs.readFileSync(schemaFile, 'utf8');
    
    // Check for main models
    const requiredModels = ['User', 'Organization', 'Business', 'Part', 'ApiKey', 'AuditLog'];
    const missingModels = requiredModels.filter(model => !schema.includes(`model ${model}`));
    
    if (missingModels.length === 0) {
      console.log('✅ All required database models present');
    } else {
      console.log(`❌ Missing models: ${missingModels.join(', ')}`);
      allTestsPassed = false;
    }
  } else {
    console.log('❌ Prisma schema file missing');
    allTestsPassed = false;
  }
} catch (error) {
  console.log('❌ Error reading database schema:', error.message);
  allTestsPassed = false;
}

// Test 5: Git hooks
console.log('\n🔗 Testing Git Hooks...');
const hooks = ['.husky/pre-commit', '.husky/commit-msg', '.husky/pre-push'];
hooks.forEach(hook => {
  if (fs.existsSync(hook)) {
    const isExecutable = fs.statSync(hook).mode & parseInt('111', 8);
    if (isExecutable) {
      console.log(`✅ ${hook} (executable)`);
    } else {
      console.log(`❌ ${hook} (not executable)`);
      allTestsPassed = false;
    }
  } else {
    console.log(`❌ ${hook} - MISSING`);
    allTestsPassed = false;
  }
});

// Test 6: CI/CD configuration
console.log('\n🚀 Testing CI/CD Configuration...');
const workflows = [
  '.github/workflows/ci.yml',
  '.github/workflows/security.yml'
];

workflows.forEach(workflow => {
  if (fs.existsSync(workflow)) {
    console.log(`✅ ${workflow}`);
  } else {
    console.log(`❌ ${workflow} - MISSING`);
    allTestsPassed = false;
  }
});

// Test 7: Environment configuration
console.log('\n⚙️ Testing Environment Configuration...');
const envFiles = ['.env.example', 'docs/ENVIRONMENT.md'];
envFiles.forEach(file => {
  if (fs.existsSync(file)) {
    console.log(`✅ ${file}`);
  } else {
    console.log(`❌ ${file} - MISSING`);
    allTestsPassed = false;
  }
});

// Test 8: Documentation
console.log('\n📚 Testing Documentation...');
const docs = [
  'README.md',
  'CONTRIBUTING.md',
  'docs/ARCHITECTURE.md',
  'docs/DEVELOPMENT.md',
  'docs/DATABASE.md',
  'docs/ENVIRONMENT.md'
];

docs.forEach(doc => {
  if (fs.existsSync(doc)) {
    console.log(`✅ ${doc}`);
  } else {
    console.log(`❌ ${doc} - MISSING`);
    allTestsPassed = false;
  }
});

// Test 9: Docker configuration
console.log('\n🐳 Testing Docker Configuration...');
const dockerFiles = ['docker-compose.yml', 'Dockerfile', '.dockerignore'];
dockerFiles.forEach(file => {
  if (fs.existsSync(file)) {
    console.log(`✅ ${file}`);
  } else {
    console.log(`❌ ${file} - MISSING`);
    allTestsPassed = false;
  }
});

// Test 10: Build tools
console.log('\n🔨 Testing Build Tools...');
const buildFiles = ['turbo.json', '.eslintrc.json', '.prettierrc.json', 'jest.config.js'];
buildFiles.forEach(file => {
  if (fs.existsSync(file)) {
    console.log(`✅ ${file}`);
  } else {
    console.log(`❌ ${file} - MISSING`);
    allTestsPassed = false;
  }
});

// Final result
console.log('\n' + '='.repeat(60));
if (allTestsPassed) {
  console.log('🎉 Phase 0 Infrastructure Setup - ALL TESTS PASSED!');
  console.log('\n✅ Complete monorepo structure with:');
  console.log('   • pnpm workspaces + Turborepo');
  console.log('   • TypeScript strict mode');
  console.log('   • Database schema with Prisma');
  console.log('   • Express.js API server');
  console.log('   • ESLint + Prettier');
  console.log('   • Husky git hooks');
  console.log('   • GitHub Actions CI/CD');
  console.log('   • Docker support');
  console.log('   • Comprehensive documentation');
  
  console.log('\n📋 Ready for Phase 1: Core API functionality');
  console.log('\n🚀 Next steps:');
  console.log('   1. npm install (install dependencies)');
  console.log('   2. cp .env.example .env (setup environment)');
  console.log('   3. make dev-db (start database)');
  console.log('   4. make db-migrate (run migrations)');
  console.log('   5. make dev (start development)');
} else {
  console.log('❌ Some tests failed. Please review the output above.');
  process.exit(1);
}