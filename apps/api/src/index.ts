import { loadConfig, validateConfig } from '@pbf/config';
import app, { startServer } from './app';

// Load and validate configuration
const config = loadConfig();
validateConfig(config);

console.log('🔧 Configuration loaded successfully');

// Start the server
startServer().catch((error) => {
  console.error('❌ Failed to start server:', error);
  process.exit(1);
});