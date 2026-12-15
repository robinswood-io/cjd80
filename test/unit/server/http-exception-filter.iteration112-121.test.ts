import { HttpException, HttpStatus } from '@nestjs/common';
import { afterEach, describe, expect, it, vi } from 'bun:test';

import { HttpExceptionFilter } from '../../../server/src/common/filters/http-exception.filter';
import { logger } from '../../../server/lib/logger';
import { ApiError } from '../../../shared/errors';
import { asArray, asRecord, createMockArgumentsHost, getSpyArg, stubEnv, unstubAllEnvs } from '../../utils/bun-test-compat';

type ResponseShape = {
  status: ReturnType<typeof vi.fn>;
  json: ReturnType<typeof vi.fn>;
};

const createResponse = (): ResponseShape => {
  const response: ResponseShape = {
    status: vi.fn(),
    json: vi.fn(),
  };
  response.status.mockReturnValue(response);
  return response;
};

describe('http-exception.filter iteration112-121', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    unstubAllEnvs();
  });

  it('iteration112: fallback 500/internal message when exception is a primitive string', () => {
    vi.spyOn(logger, 'error').mockImplementation(() => logger);
    const filter = new HttpExceptionFilter();
    const response = createResponse();

    filter.catch('boom', createMockArgumentsHost({ method: 'GET', path: '/x', query: {}, body: {} }, response));

    expect(response.status).toHaveBeenCalledWith(HttpStatus.INTERNAL_SERVER_ERROR);
    expect(response.json).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        message: 'Une erreur interne est survenue. Réessayez ou contactez le support avec l’identifiant indiqué.',
      }),
    );
  });

  it('iteration113: user fallback to anonymous when email is empty string', () => {
    const errorSpy = vi.spyOn(logger, 'error').mockImplementation(() => logger);
    const filter = new HttpExceptionFilter();
    const response = createResponse();

    filter.catch(
      new HttpException('Forbidden', HttpStatus.FORBIDDEN),
      createMockArgumentsHost({ method: 'GET', path: '/x', query: {}, body: {}, user: { email: '' } }, response),
    );

    const metadata = asRecord(getSpyArg(errorSpy.mock.calls, 0, 1));
    expect(metadata['user']).toBe('anonymous');
  });

  it('iteration114: sanitization does not mutate original query/body objects', () => {
    const errorSpy = vi.spyOn(logger, 'error').mockImplementation(() => logger);
    const filter = new HttpExceptionFilter();
    const response = createResponse();

    const query = { accessToken: 'query-secret', keep: 'safe' };
    const body = { nested: { refreshToken: 'body-secret' }, keep: true };

    filter.catch(new Error('sanitize'), createMockArgumentsHost({ method: 'POST', path: '/x', query, body }, response));

    expect(query.accessToken).toBe('query-secret');
    expect(body.nested.refreshToken).toBe('body-secret');

    const metadata = asRecord(getSpyArg(errorSpy.mock.calls, 0, 1));
    const loggedQuery = asRecord(metadata['query']);
    const loggedBody = asRecord(metadata['body']);
    const nestedBody = asRecord(loggedBody['nested']);
    expect(loggedQuery['accessToken']).toBe('[REDACTED]');
    expect(nestedBody['refreshToken']).toBe('[REDACTED]');
  });

  it('iteration115: sanitization returns new top-level objects in logs', () => {
    const errorSpy = vi.spyOn(logger, 'error').mockImplementation(() => logger);
    const filter = new HttpExceptionFilter();
    const response = createResponse();

    const query = { token: 'abc' };
    const body = { secret: 'xyz' };

    filter.catch(new Error('copy'), createMockArgumentsHost({ method: 'POST', path: '/x', query, body }, response));

    const metadata = asRecord(getSpyArg(errorSpy.mock.calls, 0, 1));
    expect(metadata['query']).not.toBe(query);
    expect(metadata['body']).not.toBe(body);
  });

  it('iteration116: sanitization handles arrays while preserving primitive entries', () => {
    const errorSpy = vi.spyOn(logger, 'error').mockImplementation(() => logger);
    const filter = new HttpExceptionFilter();
    const response = createResponse();

    const body = [{ token: 't1' }, 'plain', 7, { label: 'ok' }];

    filter.catch(new Error('array'), createMockArgumentsHost({ method: 'POST', path: '/x', query: {}, body }, response));

    const metadata = asRecord(getSpyArg(errorSpy.mock.calls, 0, 1));
    const loggedBody = asArray(metadata['body']);
    expect(loggedBody[0]).toEqual({ token: '[REDACTED]' });
    expect(loggedBody[1]).toBe('plain');
    expect(loggedBody[2]).toBe(7);
    expect(loggedBody[3]).toEqual({ label: 'ok' });
  });

  it('iteration117: masks ApiError 500 message in production but keeps error code', () => {
    stubEnv('NODE_ENV', 'production');
    vi.spyOn(logger, 'error').mockImplementation(() => logger);
    const filter = new HttpExceptionFilter();
    const response = createResponse();

    filter.catch(
      new ApiError(500, 'DB exploded', 'DB_FAILURE'),
      createMockArgumentsHost({ method: 'GET', path: '/x', query: {}, body: {} }, response),
    );

    expect(response.status).toHaveBeenCalledWith(500);
    expect(response.json).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        message: 'Une erreur interne est survenue. Réessayez ou contactez le support avec l’identifiant indiqué.',
        code: 'DB_FAILURE',
      }),
    );
  });

  it('iteration118: masks ApiError 500 message in non-production', () => {
    vi.spyOn(logger, 'error').mockImplementation(() => logger);
    const filter = new HttpExceptionFilter();
    const response = createResponse();

    filter.catch(
      new ApiError(500, 'Detailed dev error', 'DEV_500'),
      createMockArgumentsHost({ method: 'GET', path: '/x', query: {}, body: {} }, response),
    );

    expect(response.status).toHaveBeenCalledWith(500);
    expect(response.json).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        message: 'Une erreur interne est survenue. Réessayez ou contactez le support avec l’identifiant indiqué.',
        code: 'DEV_500',
      }),
    );
  });

  it('iteration119: calls status/json exactly once and keeps chaining behavior', () => {
    vi.spyOn(logger, 'error').mockImplementation(() => logger);
    const filter = new HttpExceptionFilter();
    const response = createResponse();

    filter.catch(
      new HttpException('Bad request', HttpStatus.BAD_REQUEST),
      createMockArgumentsHost({ method: 'PATCH', path: '/x', query: {}, body: {} }, response),
    );

    expect(response.status).toHaveBeenCalledTimes(1);
    expect(response.json).toHaveBeenCalledTimes(1);
  });

  it('iteration120: logs an ISO timestamp string', () => {
    const errorSpy = vi.spyOn(logger, 'error').mockImplementation(() => logger);
    const filter = new HttpExceptionFilter();
    const response = createResponse();

    filter.catch(new Error('time check'), createMockArgumentsHost({ method: 'GET', path: '/x', query: {}, body: {} }, response));

    const metadata = asRecord(getSpyArg(errorSpy.mock.calls, 0, 1));
    const timestamp = metadata['timestamp'];
    expect(typeof timestamp).toBe('string');
    if (typeof timestamp === 'string') {
      expect(Number.isNaN(Date.parse(timestamp))).toBe(false);
      expect(timestamp.includes('T')).toBe(true);
    }
  });

  it('iteration121: uses same errorId in log metadata and HTTP response payload', () => {
    const errorSpy = vi.spyOn(logger, 'error').mockImplementation(() => logger);
    const filter = new HttpExceptionFilter();
    const response = createResponse();

    filter.catch(new Error('id check'), createMockArgumentsHost({ method: 'GET', path: '/x', query: {}, body: {} }, response));

    const metadata = asRecord(getSpyArg(errorSpy.mock.calls, 0, 1));
    const payload = asRecord(response.json.mock.calls[0]?.[0]);

    expect(typeof metadata['correlationId']).toBe('string');
    expect(metadata['correlationId']).toBe(payload['errorId']);
  });
});
