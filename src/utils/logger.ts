import winston from 'winston';

const logLevel = process.env.LOG_LEVEL || 'info';
const logFormat = process.env.LOG_FORMAT || 'json';

const formats = winston.format;

const customFormat = formats.combine(
  formats.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
  formats.errors({ stack: true }),
  formats.splat(),
  logFormat === 'json'
    ? formats.json()
    : formats.printf(({ timestamp, level, message, ...meta }) => {
        const metaStr = Object.keys(meta).length ? JSON.stringify(meta, null, 2) : '';
        return `${timestamp} [${level.toUpperCase()}]: ${message} ${metaStr}`;
      })
);

export const logger = winston.createLogger({
  level: logLevel,
  format: customFormat,
  defaultMeta: { service: 'analytics-service' },
  transports: [
    new winston.transports.Console({
      format: formats.combine(
        formats.colorize(),
        formats.printf(({ timestamp, level, message, ...meta }) => {
          const metaStr = Object.keys(meta).length ? JSON.stringify(meta, null, 2) : '';
          return `${timestamp} [${level}]: ${message} ${metaStr}`;
        })
      ),
    }),
    new winston.transports.File({
      filename: 'logs/error.log',
      level: 'error',
      maxsize: 5242880, // 5MB
      maxFiles: 5,
    }),
    new winston.transports.File({
      filename: 'logs/combined.log',
      maxsize: 5242880, // 5MB
      maxFiles: 5,
    }),
  ],
});

if (process.env.NODE_ENV === 'production') {
  logger.add(
    new winston.transports.Console({
      format: formats.combine(formats.json()),
    })
  );
}

export class Logger {
  static info(message: string, meta?: any): void {
    logger.info(message, meta);
  }

  static error(message: string, error?: any): void {
    logger.error(message, error);
  }

  static warn(message: string, meta?: any): void {
    logger.warn(message, meta);
  }

  static debug(message: string, meta?: any): void {
    logger.debug(message, meta);
  }

  static verbose(message: string, meta?: any): void {
    logger.verbose(message, meta);
  }
}
