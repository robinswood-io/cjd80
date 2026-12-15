import { afterEach, describe, expect, it, vi } from 'bun:test';

import { HttpExceptionFilter } from '../../../server/src/common/filters/http-exception.filter';
import { logger } from '../../../server/lib/logger';
import { asArray, asRecord, createMockArgumentsHost, getSpyArg } from '../../utils/bun-test-compat';

type RequestShape = {
  method: string;
  path: string;
  query: unknown;
  body: unknown;
};

type ResponseShape = {
  status: ReturnType<typeof vi.fn>;
  json: ReturnType<typeof vi.fn>;
};

const createResponse = (): ResponseShape => {
  const response: ResponseShape = { status: vi.fn(), json: vi.fn() };
  response.status.mockReturnValue(response);
  return response;
};

describe('http-exception.filter iteration 99', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    Reflect.deleteProperty(process.env, 'NODE_ENV');
  });

  it('redacte récursivement objets imbriqués et tableaux', () => {
    const errorSpy = vi.spyOn(logger, 'error').mockImplementation(() => logger);

    const filter = new HttpExceptionFilter();
    const response = createResponse();
    const request: RequestShape = {
      method: 'POST',
      path: '/api/upload',
      query: [{ passwordHash: 'hash-value' }, { page: 2 }],
      body: {
        nested: {
          refreshToken: 'refresh-secret',
          profile: {
            secretValue: 'secret-value',
          },
        },
        items: [{ token: 'token-1' }, { label: 'ok' }],
      },
    };

    filter.catch(new Error('boom'), createMockArgumentsHost(request, response));

    const metadata = asRecord(getSpyArg(errorSpy.mock.calls, 0, 1));
    const loggedQuery = asArray(metadata['query']);
    const loggedBody = asRecord(metadata['body']);
    const nested = asRecord(loggedBody['nested']);
    const profile = asRecord(nested['profile']);
    const items = asArray(loggedBody['items']);

    expect(asRecord(loggedQuery[0])['passwordHash']).toBe('[REDACTED]');
    expect(asRecord(loggedQuery[1])['page']).toBe(2);
    expect(nested['refreshToken']).toBe('[REDACTED]');
    expect(profile['secretValue']).toBe('[REDACTED]');
    expect(asRecord(items[0])['token']).toBe('[REDACTED]');
    expect(asRecord(items[1])['label']).toBe('ok');
  });
});
