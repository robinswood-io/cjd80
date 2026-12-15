import type { CallHandler, ExecutionContext } from '@nestjs/common';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { firstValueFrom, of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, spyOn, vi } from 'bun:test';
import {
  createIsolatedRequire,
  expectRejection,
  getSpyArg,
  loadIsolatedModule,
} from '../../../../test/utils/bun-test-compat';
import type { LoggingInterceptor as LoggingInterceptorType } from './logging.interceptor';

type MockRequest = {
  method: string;
  path: string;
};

type MockResponse = {
  statusCode: number;
};

const cjsRequire = createIsolatedRequire(import.meta.url);

const createExecutionContext = (
  request: MockRequest,
  response: MockResponse,
): ExecutionContext => {
  const context = new ExecutionContextHost([request, response, undefined]);
  context.setType('http');
  return context;
};

describe('LoggingInterceptor', () => {
  let LoggingInterceptorCtor: typeof LoggingInterceptorType;
  let loggerMocks: {
    info: ReturnType<typeof vi.fn>;
    error: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    vi.clearAllMocks();
    cjsRequire.resetModules();

    loggerMocks = {
      info: vi.fn(),
      error: vi.fn(),
    };

    cjsRequire.mockModule('../../../lib/logger', () => ({
      logger: loggerMocks,
    }));

    LoggingInterceptorCtor = loadIsolatedModule<{ LoggingInterceptor: typeof LoggingInterceptorType }>(
      cjsRequire,
      './logging.interceptor',
      ['LoggingInterceptor'],
    ).LoggingInterceptor;
  });

  afterEach(() => {
    vi.restoreAllMocks();
    cjsRequire.resetModules();
  });

  it('returns handler result and calls call handler on success', async () => {
    const interceptor = new LoggingInterceptorCtor();
    const request: MockRequest = { method: 'GET', path: '/health' };
    const response: MockResponse = { statusCode: 200 };
    const context = createExecutionContext(request, response);

    const payload = { ok: true };
    const handleSpy = vi.fn(() => of(payload));
    const next: CallHandler = { handle: handleSpy };

    const result = await firstValueFrom(interceptor.intercept(context, next));

    expect(result).toEqual(payload);
    expect(handleSpy).toHaveBeenCalledTimes(1);
    expect(loggerMocks.info).not.toHaveBeenCalled();
  });

  it('logs successful API requests and redacts sensitive values', async () => {
    const interceptor = new LoggingInterceptorCtor();
    const request: MockRequest = { method: 'POST', path: '/api/x' };
    const response: MockResponse = { statusCode: 201 };
    const context = createExecutionContext(request, response);

    spyOn(Date, 'now').mockReturnValueOnce(1000).mockReturnValueOnce(1034);

    const payload = { token: 'jwt-secret' };
    const next: CallHandler = { handle: () => of(payload) };

    await firstValueFrom(interceptor.intercept(context, next));

    expect(loggerMocks.info).toHaveBeenCalledTimes(1);

    const loggedMessage = getSpyArg(loggerMocks.info.mock.calls, 0, 0);
    expect(typeof loggedMessage).toBe('string');
    expect(loggedMessage).toContain('POST /api/x 201 in 34ms');
    expect(loggedMessage).toContain('[REDACTED]');
    expect(loggedMessage).not.toContain('top-secret');
    expect(loggedMessage).not.toContain('jwt-secret');
  });

  it('propagates errors and logs them with context', async () => {
    const interceptor = new LoggingInterceptorCtor();
    const request: MockRequest = { method: 'PATCH', path: '/api/members/42' };
    const response: MockResponse = { statusCode: 500 };
    const context = createExecutionContext(request, response);

    spyOn(Date, 'now').mockReturnValueOnce(2000).mockReturnValueOnce(2061);

    const boom = new Error('boom');
    const next: CallHandler = {
      handle: () => throwError(() => boom),
    };

    const caught = await expectRejection(firstValueFrom(interceptor.intercept(context, next)));
    expect(caught).toBe(boom);

    expect(loggerMocks.error).toHaveBeenCalledTimes(1);
    const errorMessage = getSpyArg(loggerMocks.error.mock.calls, 0, 0);
    const errorMeta = getSpyArg(loggerMocks.error.mock.calls, 0, 1);

    expect(errorMessage).toContain('[API] PATCH /api/members/42 - Error in 61ms');
    expect(errorMeta).toEqual({ error: boom });
  });

  it('logs API request without payload when handler emits null', async () => {
    const interceptor = new LoggingInterceptorCtor();
    const request: MockRequest = { method: 'GET', path: '/api/no-data' };
    const response: MockResponse = { statusCode: 204 };
    const context = createExecutionContext(request, response);

    spyOn(Date, 'now').mockReturnValueOnce(3000).mockReturnValueOnce(3008);

    const next: CallHandler = { handle: () => of(null) };

    await firstValueFrom(interceptor.intercept(context, next));

    expect(loggerMocks.info).toHaveBeenCalledTimes(1);
    const loggedMessage = getSpyArg(loggerMocks.info.mock.calls, 0, 0);
    expect(loggedMessage).toContain('GET /api/no-data 204 in 8ms');
    expect(loggedMessage).not.toContain('::');
  });

  it('sanitizes nested array/object secrets and truncates long log lines', async () => {
    const interceptor = new LoggingInterceptorCtor();
    const request: MockRequest = { method: 'POST', path: '/api/truncation-check' };
    const response: MockResponse = { statusCode: 200 };
    const context = createExecutionContext(request, response);

    spyOn(Date, 'now').mockReturnValueOnce(4000).mockReturnValueOnce(4042);

    const payload = {
      access_token: 'should-not-leak',
      nested: [{ profile: { 'bearer-token': 'hide-me' } }],
      description: 'x'.repeat(250),
    };

    const next: CallHandler = { handle: () => of(payload) };

    await firstValueFrom(interceptor.intercept(context, next));

    expect(loggerMocks.info).toHaveBeenCalledTimes(1);
    const loggedMessage = getSpyArg(loggerMocks.info.mock.calls, 0, 0);
    if (typeof loggedMessage !== 'string') {
      throw new Error('Expected logged message string');
    }
    expect(loggedMessage).toContain('[REDACTED]');
    expect(loggedMessage).not.toContain('should-not-leak');
    expect(loggedMessage).not.toContain('hide-me');
    expect(loggedMessage.endsWith('…')).toBe(true);
    expect(loggedMessage.length).toBe(80);
  });
});
