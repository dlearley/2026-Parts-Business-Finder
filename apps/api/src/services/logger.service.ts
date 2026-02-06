import winston from 'winston';

const { combine, timestamp, json, errors, colorize, printf } = winston.format;

const logFormat = printf(({ level, message, timestamp, stack, ...metadata }) => {
  return `${timestamp} [${level}]: ${stack || message} ${Object.keys(metadata).length ? JSON.stringify(metadata) : ''}`;
});

export const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: combine(
    timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
    errors({ stack: true }),
    process.env.NODE_ENV === 'development' ? colorize() : json(),
    process.env.NODE_ENV === 'development' ? logFormat : json()
  ),
  defaultMeta: { service: 'parts-business-finder-api' },
  transports: [
    new winston.transports.Console()
  ],
});

// Sensitive data redaction
const sensitiveFields = ['password', 'token', 'secret', 'authorization'];
export const redactSensitiveData = (data: any) => {
  if (typeof data !== 'object' || data === null) return data;
  const redacted = { ...data };
  for (const key of Object.keys(redacted)) {
    if (sensitiveFields.includes(key.toLowerCase())) {
      redacted[key] = '***REDACTED***';
    } else if (typeof redacted[key] === 'object') {
      redacted[key] = redactSensitiveData(redacted[key]);
    }
  }
  return redacted;
};
