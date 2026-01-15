import dotenv from 'dotenv';
import { logger } from '../utils/logger';
import { elasticsearchClient } from '../elasticsearch/client';
import { indexManager } from '../elasticsearch/index-manager';
import { indexingQueue } from '../cdc/indexing-queue';
import { searchCache } from '../search/search-cache';

dotenv.config();

async function healthCheck() {
  logger.info('Running health check...');

  const results: any = {
    elasticsearch: false,
    indexes: false,
    queue: false,
    cache: false,
  };

  try {
    results.elasticsearch = await elasticsearchClient.checkConnection();
    logger.info('Elasticsearch health:', results.elasticsearch ? 'OK' : 'FAILED');
  } catch (error) {
    logger.error('Elasticsearch health check failed', { error });
  }

  try {
    const indexesInfo = await indexManager.getAllIndexesInfo();
    results.indexes = indexesInfo.length > 0;
    results.indexesInfo = indexesInfo;
    logger.info('Indexes health:', results.indexes ? 'OK' : 'FAILED', { count: indexesInfo.length });
  } catch (error) {
    logger.error('Indexes health check failed', { error });
  }

  try {
    const queueStats = await indexingQueue.getQueueStats();
    results.queue = true;
    results.queueStats = queueStats;
    logger.info('Queue health: OK', { stats: queueStats });
  } catch (error) {
    logger.error('Queue health check failed', { error });
  }

  try {
    const cacheStats = await searchCache.getStats();
    results.cache = true;
    results.cacheStats = cacheStats;
    logger.info('Cache health: OK', { stats: cacheStats });
  } catch (error) {
    logger.error('Cache health check failed', { error });
  }

  const allHealthy = Object.values(results).every((v) => v === true);

  console.log('\n=== Health Check Results ===');
  console.log(`Elasticsearch: ${results.elasticsearch ? '✓' : '✗'}`);
  console.log(`Indexes: ${results.indexes ? '✓' : '✗'} (${results.indexesInfo?.length || 0} indexes)`);
  console.log(`Queue: ${results.queue ? '✓' : '✗'}`);
  console.log(`Cache: ${results.cache ? '✓' : '✗'}`);
  console.log('\n');

  if (allHealthy) {
    logger.info('All systems healthy');
    process.exit(0);
  } else {
    logger.error('Some systems are unhealthy');
    process.exit(1);
  }
}

healthCheck();
