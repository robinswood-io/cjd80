import { describe, expect, it } from 'bun:test';
import { logger } from '../../../server/lib/logger';
import { asRecord, expectAny, hasObjectKeys } from '../../utils/bun-test-compat';

type SerializableRecord = Record<string | symbol, unknown>;

type LoggerFormat = {
  options?: Record<string, unknown>;
  transform: (info: SerializableRecord, options?: unknown) => SerializableRecord | false;
};

type LoggerTransportLike = {
  name?: string;
  level?: string;
};

const MESSAGE_SYMBOL = Symbol.for('message');

const parseFormattedMessage = (formattedInfo: SerializableRecord): Record<string, unknown> => {
  const serialized = formattedInfo[MESSAGE_SYMBOL];
  expect(typeof serialized).toBe('string');
  if (typeof serialized !== 'string') {
    throw new Error('Expected serialized log string');
  }
  const parsed: unknown = JSON.parse(serialized);
  return asRecord(parsed);
};

function getLoggerFormat(): LoggerFormat {
  const formatVal: unknown = Reflect.get(logger, 'format');
  if (!hasObjectKeys<LoggerFormat>(formatVal, ['transform'])) {
    throw new Error('Expected logger.format with transform');
  }
  return formatVal;
}

function getLoggerTransports(): LoggerTransportLike[] {
  const transportsVal: unknown = Reflect.get(logger, 'transports');
  if (!Array.isArray(transportsVal)) {
    throw new Error('Expected logger.transports array');
  }
  return transportsVal.map((t: unknown) => {
    const rec = asRecord(t);
    return {
      ...(typeof rec['name'] === 'string' ? { name: rec['name'] } : {}),
      ...(typeof rec['level'] === 'string' ? { level: rec['level'] } : {}),
    };
  });
}

describe('server/lib/logger.js - iteration 4 targeted tests', () => {
  it('exposes expected log levels and transports', () => {
    const level: unknown = Reflect.get(logger, 'level');
    const levels: unknown = Reflect.get(logger, 'levels');
    const transports = getLoggerTransports();

    expect(['debug', 'info', 'warn', 'error']).toContain(String(level));
    expect(levels).toMatchObject({
      error: expectAny(Number),
      warn: expectAny(Number),
      info: expectAny(Number),
      debug: expectAny(Number),
    });

    expect(transports.some((transport) => transport.name === 'console')).toBe(true);
    expect(transports.some((transport) => transport.level === 'error')).toBe(true);
  });

  it('applies timestamped JSON format on log entries', () => {
    const format = getLoggerFormat();
    const formatted = format.transform(
      {
        level: 'info',
        message: 'healthcheck completed',
        requestId: 'req-42',
      },
      format.options,
    );

    expect(formatted).not.toBe(false);
    if (formatted === false) return;
    expect(typeof formatted['timestamp']).toBe('string');
    if (typeof formatted['timestamp'] === 'string') {
      expect(formatted['timestamp']).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/);
    }

    const parsed = parseFormattedMessage(formatted);
    expect(parsed).toMatchObject({
      level: 'info',
      message: 'healthcheck completed',
      requestId: 'req-42',
      timestamp: expectAny(String),
    });
  });

  it('redacts sensitive payload fields recursively and at top-level', () => {
    const format = getLoggerFormat();
    const formatted = format.transform(
      {
        level: 'info',
        message: 'web-push payload',
        token: 'token-secret',
        subscription: {
          endpoint: 'https://push.example/subscription/abc',
          auth: 'auth-secret',
          p256dh: 'p256dh-secret',
        },
        payload: {
          sessionId: 'session-secret',
          nested: {
            apiKey: 'api-key-secret',
            safe: 'visible-value',
          },
        },
      },
      format.options,
    );

    expect(formatted).not.toBe(false);
    if (formatted === false) return;
    const parsed = parseFormattedMessage(formatted);

    expect(parsed['token']).toBe('[REDACTED]');

    const parsedSubscription = asRecord(parsed['subscription']);
    expect(parsedSubscription['endpoint']).toBe('https://push.example/subscription/abc');
    expect(parsedSubscription['auth']).toBe('[REDACTED]');
    expect(parsedSubscription['p256dh']).toBe('[REDACTED]');

    const parsedPayload = asRecord(parsed['payload']);
    expect(parsedPayload['sessionId']).toBe('[REDACTED]');
    const nestedPayload = asRecord(parsedPayload['nested']);
    expect(nestedPayload['apiKey']).toBe('[REDACTED]');
    expect(nestedPayload['safe']).toBe('visible-value');
  });

  it('serializes Error metadata with message and stack', () => {
    const format = getLoggerFormat();
    const formatted = format.transform(
      {
        level: 'error',
        message: 'smtp send failed',
        error: new Error('SMTP timeout'),
      },
      format.options,
    );

    expect(formatted).not.toBe(false);
    if (formatted === false) return;
    const parsed = parseFormattedMessage(formatted);

    const parsedError = asRecord(parsed['error']);
    expect(parsedError['message']).toBe('SMTP timeout');
    expect(typeof parsedError['stack']).toBe('string');
    if (typeof parsedError['stack'] === 'string') {
      expect(parsedError['stack']).toContain('SMTP timeout');
    }
  });
});
