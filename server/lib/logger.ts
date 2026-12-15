import winston from 'winston';
import { existsSync, mkdirSync } from 'fs';
import { join } from 'path';

const { combine, timestamp, printf, colorize, errors, json } = winston.format;

// Utiliser process.cwd() pour que le chemin soit relatif au projet
// En production (Docker), cwd = /app, donc logs = /app/logs
const logsDir = join(process.cwd(), 'logs');
if (!existsSync(logsDir)) {
  mkdirSync(logsDir, { recursive: true });
}

// List of sensitive fields to redact from logs
const sensitiveFields = ['password', 'token', 'auth', 'p256dh', 'secret', 'apiKey', 'sessionId'];
const sensitiveFieldSet = new Set(sensitiveFields);
const protectedMetadataKeys = new Set(['level', 'message', 'timestamp', 'stack']);

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== 'object') {
    return false;
  }
  return Object.getPrototypeOf(value) === Object.prototype;
}

function sanitizeValue(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(sanitizeValue);
  }
  if (!isPlainObject(value)) {
    return value;
  }
  const sanitizedObject: Record<string, unknown> = {};
  Object.entries(value).forEach(([field, fieldValue]) => {
    if (sensitiveFieldSet.has(field)) {
      sanitizedObject[field] = '[REDACTED]';
      return;
    }
    sanitizedObject[field] = sanitizeValue(fieldValue);
  });
  return sanitizedObject;
}

// Custom format to sanitize sensitive data
const sanitizeMetadata = winston.format((info) => {
  Object.entries(info).forEach(([key, value]) => {
    if (protectedMetadataKeys.has(key)) {
      return;
    }
    if (sensitiveFieldSet.has(key)) {
      info[key] = '[REDACTED]';
      return;
    }
    info[key] = sanitizeValue(value);
  });

  return info;
});

// Custom format to extract error details
const errorFormat = winston.format((info) => {
  const errVal = info['error'];
  if (errVal instanceof Error) {
    const ownProps = Object.fromEntries(Object.entries(errVal));
    info['error'] = {
      ...ownProps,
      name: errVal.name,
      message: errVal.message,
      stack: errVal.stack,
    };
  }
  return info;
});

function unknownToLogText(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean' || typeof value === 'bigint') return String(value);
  return JSON.stringify(value) ?? '';
}

const logFormat = printf(({ level, message, timestamp: logTimestamp, stack, ...metadata }) => {
  let msg = `${unknownToLogText(logTimestamp)} [${level}]: ${unknownToLogText(message)}`;
  if (Object.keys(metadata).length > 0) {
    msg += ` ${JSON.stringify(metadata)}`;
  }
  if (stack) {
    msg += `\n${unknownToLogText(stack)}`;
  }
  return msg;
});

const consoleTransport = new winston.transports.Console({
  format: combine(
    colorize({ all: true }),
    logFormat
  )
});

const combinedTransport = new winston.transports.File({
  filename: join(logsDir, 'combined.log'),
  format: combine(
    timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
    json()
  )
});

const errorTransport = new winston.transports.File({
  filename: join(logsDir, 'error.log'),
  level: 'error',
  format: combine(
    timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
    json()
  )
});

interface TransportSink {
  add(
    transport:
      | winston.transports.ConsoleTransportInstance
      | winston.transports.FileTransportInstance,
  ): unknown;
}

const rawLogger = winston.createLogger({
  level: process.env['LOG_LEVEL'] || (process.env['NODE_ENV'] === 'production' ? 'info' : 'debug'),
  format: combine(
    sanitizeMetadata(),
    errorFormat(),
    errors({ stack: true }),
    timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
    json()
  ),
  transports: [],
});

const sink: TransportSink = rawLogger;
sink.add(consoleTransport);
sink.add(combinedTransport);
sink.add(errorTransport);

export const logger = rawLogger;
