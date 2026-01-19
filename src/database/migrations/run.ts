import { Pool } from 'pg';
import { Logger } from '../utils/logger';
import fs from 'fs';
import path from 'path';

const db = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5432'),
  database: process.env.DB_NAME || 'parts_finder_analytics',
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'password',
});

async function runMigrations() {
  try {
    Logger.info('Starting database migrations...');

    // Read the SQL schema file
    const schemaPath = path.join(__dirname, '../database/schema/analytics.sql');
    const schemaSql = fs.readFileSync(schemaPath, 'utf8');

    // Execute the schema
    await db.query(schemaSql);

    Logger.info('Database migrations completed successfully');

    // Close the connection
    await db.end();
    process.exit(0);
  } catch (error) {
    Logger.error('Database migrations failed', { error });
    await db.end();
    process.exit(1);
  }
}

runMigrations();
