import pg from 'pg';
import fp from 'fastify-plugin';

const { Pool } = pg;

async function databasePlugin(fastify, options) {
  const pool = new Pool({
    connectionString: options.connectionString || process.env.DATABASE_URL,
    min: Number(process.env.DATABASE_POOL_MIN ?? 2),
    max: Number(process.env.DATABASE_POOL_MAX ?? 10)
  });

  pool.on('error', (err) => {
    fastify.log.error({ err }, 'Unexpected database pool error');
  });

  fastify.decorate('db', pool);

  fastify.addHook('onClose', async () => {
    await pool.end();
  });
}

export default fp(databasePlugin);
