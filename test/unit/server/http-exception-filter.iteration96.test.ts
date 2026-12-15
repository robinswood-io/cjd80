import { HttpStatus } from '@nestjs/common';
import { afterEach, describe, expect, it, vi } from 'bun:test';

import { HttpExceptionFilter } from '../../../server/src/common/filters/http-exception.filter';
import { logger } from '../../../server/lib/logger';
import { asRecord, createMockArgumentsHost, getSpyArg } from '../../utils/bun-test-compat';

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

describe('http-exception.filter iteration 96', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    Reflect.deleteProperty(process.env, 'NODE_ENV');
  });

  it('gère une exception non Error/non HttpException avec fallback 500', () => {
    const errorSpy = vi.spyOn(logger, 'error').mockImplementation(() => logger);

    const filter = new HttpExceptionFilter();
    const response = createResponse();
    const request: RequestShape = { method: 'GET', path: '/api/unknown', query: {}, body: {} };

    filter.catch({ type: 'mystery' }, createMockArgumentsHost(request, response));

    expect(response.status).toHaveBeenCalledWith(HttpStatus.INTERNAL_SERVER_ERROR);

    const payload = asRecord(response.json.mock.calls[0]?.[0]);
    expect(payload).toMatchObject({
      success: false,
      message: 'Une erreur interne est survenue. Réessayez ou contactez le support avec l’identifiant indiqué.',
    });

    const metadata = asRecord(getSpyArg(errorSpy.mock.calls, 0, 1));
    expect(metadata['errorName']).toBe('Unknown');
    expect(metadata['stack']).toBeUndefined();
  });
});
