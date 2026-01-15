import dotenv from 'dotenv';
import { logger } from '../utils/logger';
import { indexManager } from '../elasticsearch/index-manager';
import { documentIndexer } from '../cdc/document-indexer';
import { Client as PGClient } from 'pg';
import { config } from '../config';

dotenv.config();

async function reindex(indexName?: string) {
  logger.info('Starting reindex process...', { indexName });

  const pgClient = new PGClient({
    host: config.postgres.host,
    port: config.postgres.port,
    database: config.postgres.database,
    user: config.postgres.user,
    password: config.postgres.password,
  });

  try {
    await pgClient.connect();

    const indexes = indexName ? [indexName] : ['parts', 'businesses', 'dealers', 'documents', 'articles'];

    for (const idx of indexes) {
      logger.info(`Reindexing ${idx}...`);
      await reindexTable(pgClient, idx);
    }

    logger.info('Reindex complete');
    process.exit(0);
  } catch (error) {
    logger.error('Reindex failed', { error });
    process.exit(1);
  } finally {
    await pgClient.end();
  }
}

async function reindexTable(pgClient: PGClient, table: string) {
  const offset = 0;
  const batchSize = config.reindex.batchSize;
  let hasMore = true;
  let totalIndexed = 0;

  while (hasMore) {
    const query = `
      SELECT * FROM ${table}
      ORDER BY created_at
      LIMIT $1 OFFSET $2
    `;

    const result = await pgClient.query(query, [batchSize, offset]);

    if (result.rows.length === 0) {
      hasMore = false;
      break;
    }

    await documentIndexer.bulkIndex(table, result.rows);
    totalIndexed += result.rows.length;

    logger.info(`Indexed ${totalIndexed} documents from ${table}`);

    if (result.rows.length < batchSize) {
      hasMore = false;
    }
  }

  logger.info(`Completed reindexing ${table}`, { totalIndexed });

  if (totalIndexed > 0) {
    await indexManager.optimizeIndex(table);
  }
}

const args = process.argv.slice(2);
const indexName = args[0];

reindex(indexName);
