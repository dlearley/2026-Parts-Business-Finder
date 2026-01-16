import { createServer } from 'http';
import app from './app.js';
import { loggerService } from './services/logger.service.js';
import { prisma } from './config/database.js';

const PORT = parseInt(process.env.PORT || '3000');

/**
 * Initialize and start the API server
 */
async function startServer(): Promise<void> {
  try {
    // Log configuration on startup
    console.log('🚀 Starting 2026 Parts Business Finder API Server');
    console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
    console.log(`Port: ${PORT}`);
    console.log(`Version: 0.1.0`);
    
    // Initialize database connection
    loggerService.info('Initializing database connection...');
    try {
      await prisma.$queryRaw`SELECT 1`;
      loggerService.info('✅ Database connection established');
    } catch (error) {
      loggerService.warn('⚠️  Database connection failed - server will start but database operations may fail');
    }
    
    // Create HTTP server
    const server = createServer(app);
    
    // Configure server
    server.keepAliveTimeout = 30000;
    server.headersTimeout = 30000;
    
    // Start server
    server.listen(PORT, '0.0.0.0', () => {
      loggerService.info('🚀 Server started successfully', {
        port: PORT,
        environment: process.env.NODE_ENV || 'development',
        version: '0.1.0',
        nodeVersion: process.version
      });
    });
    
    // Setup graceful shutdown
    setupGracefulShutdown(server);
    
  } catch (error) {
    loggerService.error('Failed to start server:', error);
    process.exit(1);
  }
}

/**
 * Setup graceful shutdown handlers
 */
function setupGracefulShutdown(server: ReturnType<typeof createServer>): void {
  const gracefulShutdown = async (signal: string): Promise<void> => {
    loggerService.info(`Received ${signal}, starting graceful shutdown...`);
    
    try {
      // Stop accepting new connections
      server.close();
      
      // Shutdown database connections
      loggerService.info('Closing database connections...');
      await prisma.$disconnect();
      
      loggerService.info('✅ Graceful shutdown completed');
      process.exit(0);
    } catch (error) {
      loggerService.error('Error during graceful shutdown:', error);
      process.exit(1);
    }
  };
  
  // Handle shutdown signals
  process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
  process.on('SIGINT', () => gracefulShutdown('SIGINT'));
  
  // Handle uncaught exceptions
  process.on('uncaughtException', (error) => {
    loggerService.error('Uncaught exception:', error);
    gracefulShutdown('UNCAUGHT_EXCEPTION');
  });
  
  process.on('unhandledRejection', (reason, promise) => {
    loggerService.error('Unhandled promise rejection:', { reason, promise });
    gracefulShutdown('UNHANDLED_REJECTION');
  });
}

// Start the server
startServer().catch((error) => {
  console.error('Failed to start server:', error);
  process.exit(1);
});