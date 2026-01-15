import dotenv from 'dotenv';
import { logger } from './utils/logger';
import { server } from './server';

dotenv.config();

async function main() {
  try {
    logger.info('Starting 2026 Parts Business Finder - Search Service');
    await server.start();
  } catch (error) {
    logger.error('Failed to start application', { error });
    process.exit(1);
  }
}

if (require.main === module) {
  main();
}
