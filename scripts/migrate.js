import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import dotenv from 'dotenv';

dotenv.config();

const { Pool } = pg;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function migrate() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error('DATABASE_URL is required');
  }

  const pool = new Pool({
    connectionString: databaseUrl,
    min: Number(process.env.DATABASE_POOL_MIN ?? 0),
    max: Number(process.env.DATABASE_POOL_MAX ?? 10)
  });

  try {
    const schemaPath = path.join(__dirname, '..', 'src', 'db', 'schema.sql');
    const schemaSql = await fs.readFile(schemaPath, 'utf8');

    await pool.query('BEGIN');
    await pool.query(schemaSql);
    await pool.query('COMMIT');

    // eslint-disable-next-line no-console
    console.log('Database migration completed successfully');
  } catch (err) {
    await pool.query('ROLLBACK');
    // eslint-disable-next-line no-console
    console.error('Database migration failed:', err);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

migrate();
