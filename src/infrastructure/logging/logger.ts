/**
 * Winston Logger Configuration
 * Structured logging for production
 */

import winston from 'winston';
import path from 'path';
import { sanitizeData } from '../../utils/security';

const logFormat = process.env.LOG_FORMAT || 'json';
const logLevel = process.env.LOG_LEVEL || 'info';

// Custom format to sanitize sensitive data in logs
const sanitizeFormat = winston.format((info) => {
  // Sanitize meta data (everything except message, level, timestamp)
  if (info && typeof info === 'object') {
    const sanitized = { ...info };
    // Sanitize all properties except Winston's internal ones
    const keysToSanitize = Object.keys(sanitized).filter(
      (key) => !['message', 'level', 'timestamp', 'service', 'environment'].includes(key)
    );
    for (const key of keysToSanitize) {
      sanitized[key] = sanitizeData(sanitized[key]);
    }
    return sanitized;
  }
  return info;
})();

// Define log format
const jsonFormat = winston.format.combine(
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
  winston.format.errors({ stack: true }),
  sanitizeFormat,
  winston.format.json()
);

const simpleFormat = winston.format.combine(
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
  winston.format.errors({ stack: true }),
  sanitizeFormat,
  winston.format.printf(({ timestamp, level, message, ...meta }) => {
    const metaStr = Object.keys(meta).length ? JSON.stringify(meta) : '';
    return `${timestamp} [${level.toUpperCase()}] ${message} ${metaStr}`;
  })
);

// Create transports
const transports: winston.transport[] = [
  // Console transport (always enabled)
  new winston.transports.Console({
    format: logFormat === 'json' ? jsonFormat : simpleFormat,
  }),
];

// File transport for errors (production)
if (process.env.NODE_ENV === 'production') {
  const logsDir = process.env.LOGS_DIR || './logs';

  transports.push(
    new winston.transports.File({
      filename: path.join(logsDir, 'error.log'),
      level: 'error',
      format: jsonFormat,
      maxsize: 5242880, // 5MB
      maxFiles: 5,
    }),
    new winston.transports.File({
      filename: path.join(logsDir, 'combined.log'),
      format: jsonFormat,
      maxsize: 5242880, // 5MB
      maxFiles: 5,
    })
  );
}

// Create logger instance
export const logger = winston.createLogger({
  level: logLevel,
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.errors({ stack: true })
  ),
  defaultMeta: {
    service: 'payments-mojo',
    environment: process.env.NODE_ENV || 'development',
  },
  transports,
  // Don't exit on handled exceptions
  exitOnError: false,
});

// Create stream for Express morgan-like logging
export const loggerStream = {
  write: (message: string) => {
    logger.info(message.trim());
  },
};

export default logger;
