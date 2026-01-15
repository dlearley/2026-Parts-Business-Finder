import dotenv from 'dotenv';
import { logger } from '../utils/logger';
import { indexManager } from '../elasticsearch/index-manager';

dotenv.config();

async function migrateIndices() {
  logger.info('Starting index migration...');

  try {
    const success = await indexManager.initializeAllIndexes();

    if (success) {
      logger.info('All indices migrated successfully');
      process.exit(0);
    } else {
      logger.error('Some indices failed to migrate');
      process.exit(1);
    }
  } catch (error) {
    logger.error('Migration failed', { error });
    process.exit(1);
  }
}

migrateIndices();
