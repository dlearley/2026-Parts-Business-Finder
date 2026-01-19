import dotenv from 'dotenv';
import pg from 'pg';
import readline from 'node:readline';
import { ApiKeyService } from '../src/services/api-key.service.js';

dotenv.config();

const { Pool } = pg;

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

function question(query) {
  return new Promise((resolve) => rl.question(query, resolve));
}

async function main() {
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    min: 1,
    max: 2
  });

  const logger = {
    error: (msg) => console.error(msg)
  };

  const apiKeyService = new ApiKeyService(pool, logger);

  console.log('=== API Key Generator ===\n');

  const name = await question('API key name: ');
  const description = await question('Description (optional): ');
  const tierInput = await question('Tier (free/pro/enterprise) [free]: ');
  const tier = tierInput.trim() || 'free';
  const envInput = await question('Environment (live/test) [live]: ');
  const environment = envInput.trim() || 'live';
  const scopesInput = await question('Scopes (comma-separated, e.g., read:parts,write:parts): ');
  const scopes = scopesInput
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s.length > 0);

  console.log('\nGenerating API key...\n');

  const result = await apiKeyService.createApiKey({
    name: name || 'Unnamed Key',
    description: description || null,
    tier,
    environment,
    scopes,
    createdBy: 'cli'
  });

  console.log('✅ API key created successfully!\n');
  console.log('━'.repeat(60));
  console.log('🔑 API Key (copy this, it will only be shown once):');
  console.log(`   ${result.rawKey}`);
  console.log('━'.repeat(60));
  console.log(`\nKey ID:           ${result.key_id}`);
  console.log(`Name:             ${result.name}`);
  console.log(`Tier:             ${result.tier}`);
  console.log(`Environment:      ${result.environment}`);
  console.log(`Scopes:           ${result.scopes.length > 0 ? result.scopes.join(', ') : 'none'}`);
  console.log(`Rate Limit:       ${result.rate_limit_per_minute} requests/minute`);
  console.log(`Monthly Quota:    ${result.monthly_quota} requests/month`);
  console.log(`Created:          ${result.created_at}`);
  console.log('\n✅ Save this API key securely - it cannot be retrieved again!\n');

  await pool.end();
  rl.close();
}

main().catch((err) => {
  console.error('Error:', err);
  process.exit(1);
});
