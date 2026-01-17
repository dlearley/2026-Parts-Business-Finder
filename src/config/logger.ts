import winston from 'winston';

const logLevel = process.env.LOG_LEVEL || 'info';

export const createLogger = (context = 'app') => {
  return winston.createLogger({
    level: logLevel,
    format: winston.format.combine(
      winston.format.timestamp(),
      winston.format.errors({ stack: true }),
      winston.format.json()
    ),
    defaultMeta: { service: 'parts-finder', context },
    transports: [
      new winston.transports.Console({
        format: winston.format.combine(
          winston.format.colorize(),
          winston.format.printf(({ timestamp, level, message, context, ...meta }) => {
            const metaStr = Object.keys(meta).length ? JSON.stringify(meta) : '';
            return `[${timestamp}] [${context}] ${level}: ${message} ${metaStr}`;
          })
        ),
      }),
    ],
  });
};

export const logger = createLogger();
