import { HttpException, HttpStatus } from '@nestjs/common';
import { afterEach, beforeEach, describe, expect, it, vi } from 'bun:test';
import { ApiError as ApiErrorType } from '../../../../shared/errors';
import {
  asRecord,
  createIsolatedRequire,
  createMockArgumentsHost,
  getSpyArg,
  loadIsolatedModule,
  stubEnv,
  unstubAllEnvs,
} from '../../../../test/utils/bun-test-compat';
import type { HttpExceptionFilter as HttpExceptionFilterType } from './http-exception.filter';

const cjsRequire = createIsolatedRequire(import.meta.url);

describe('HttpExceptionFilter secure compatibility', () => {
  let HttpExceptionFilterCtor: typeof HttpExceptionFilterType;
  let ApiErrorCtor: typeof ApiErrorType;
  let loggerErrorMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    vi.clearAllMocks();
    cjsRequire.resetModules();

    loggerErrorMock = vi.fn();
    cjsRequire.mockModule('../../../lib/logger', () => ({ logger: { error: loggerErrorMock } }));
    cjsRequire.mockModule('nanoid', () => ({ nanoid: () => 'iter-error-id' }));

    ApiErrorCtor = loadIsolatedModule<{ ApiError: typeof ApiErrorType }>(
      cjsRequire,
      '../../../../shared/errors',
      ['ApiError'],
    ).ApiError;
    HttpExceptionFilterCtor = loadIsolatedModule<{ HttpExceptionFilter: typeof HttpExceptionFilterType }>(
      cjsRequire,
      './http-exception.filter',
      ['HttpExceptionFilter'],
    ).HttpExceptionFilter;
  });

  afterEach(() => {
    unstubAllEnvs();
    cjsRequire.resetModules();
  });

  function run(exception: unknown, request: Record<string, unknown> = {}) {
    const json = vi.fn();
    const response = { status: vi.fn().mockReturnValue({ json }), json };
    const req = { method: 'GET', path: '/api/x', query: {}, body: {}, headers: {}, ...request };
    const host = createMockArgumentsHost(req, response);
    new HttpExceptionFilterCtor().catch(exception, host);
    return {
      payload: asRecord(getSpyArg(json.mock.calls, 0, 0)),
      log: asRecord(getSpyArg(loggerErrorMock.mock.calls, 0, 1)),
    };
  }

  it('conserve un code ApiError stable sans exposer son message', () => {
    const { payload } = run(new ApiErrorCtor(409, 'postgresql://private', 'DOMAIN_INVALID'));
    expect(payload['code']).toBe('DOMAIN_INVALID');
    expect(payload['message']).toBe(
      'Cette action est en conflit avec les données existantes. Actualisez puis réessayez.',
    );
    expect(JSON.stringify(payload)).not.toContain('postgresql');
  });

  it('masque toujours une erreur interne, quel que soit NODE_ENV', () => {
    stubEnv('NODE_ENV', 'development');
    const { payload } = run(
      new HttpException(
        '/srv/storage/private stack token=abcdefghijklmnopqrstuvwxyz',
        HttpStatus.INTERNAL_SERVER_ERROR,
      ),
    );
    expect(payload).toMatchObject({
      success: false,
      code: 'INTERNAL_ERROR',
      correlationId: 'iter-error-id',
    });
    expect(JSON.stringify(payload)).not.toMatch(/\/srv|stack|abcdefghijklmnopqrstuvwxyz/);
  });

  it('masque récursivement les données sensibles des journaux', () => {
    const { log } = run(new Error('failure'), {
      query: { token: 'secret', page: '1' },
      body: { nested: { password: 'secret', keep: 'ok' }, items: [{ api_key: 'secret' }] },
    });
    expect(log['query']).toEqual({ token: '[REDACTED]', page: '1' });
    expect(log['body']).toEqual({
      nested: { password: '[REDACTED]', keep: 'ok' },
      items: [{ api_key: '[REDACTED]' }],
    });
  });

  it('journalise la corrélation et les métadonnées de requête', () => {
    const { log } = run(new Error('failure'), {
      method: 'POST',
      path: '/api/forms',
      user: { email: 'admin@example.com' },
    });
    expect(log).toMatchObject({
      correlationId: 'iter-error-id',
      method: 'POST',
      path: '/api/forms',
      user: 'admin@example.com',
      statusCode: 500,
    });
  });
});
