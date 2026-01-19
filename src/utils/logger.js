const winston = require('winston');
const config = require('../config');

const logger = winston.createLogger({
  level: config.monitoring.logLevel,
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.errors({ stack: true }),
    winston.format.json()
  ),
  defaultMeta: { service: 'webhook-service' },
  transports: []
});

// Add console transport for non-production environments
if (config.server.nodeEnv !== 'production') {
  logger.add(new winston.transports.Console({
    format: winston.format.simple()
  }));
}

// Add file transports only if not in test environment
if (config.server.nodeEnv !== 'test') {
  logger.add(new winston.transports.File({ 
    filename: 'logs/error.log', 
    level: 'error',
    handleExceptions: true,
    handleRejections: true
  }));
  logger.add(new winston.transports.File({ 
    filename: 'logs/combined.log',
    handleExceptions: true,
    handleRejections: true
  }));
}

module.exports = logger;