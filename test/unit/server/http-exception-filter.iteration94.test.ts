import { HttpStatus } from '@nestjs/common';
import { afterEach, describe, expect, it, vi } from 'bun:test';

import { HttpExceptionFilter } from '../../../server/src/common/filters/http-exception.filter';
import { logger } from '../../../server/lib/logger';
import { asRecord, createMockArgumentsHost, getSpyArg, stubEnv, unstubAllEnvs } from '../../utils/bun-test-compat';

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

describe('http-exception.filter iteration 94', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    unstubAllEnvs();
  });

  it('masque le message en production pour erreur 500', () => {
    stubEnv('NODE_ENV', 'production');
    const errorSpy = vi.spyOn(logger, 'error').mockImplementation(() => logger);

    const filter = new HttpExceptionFilter();
    const response = createResponse();
    const request: RequestShape = { method: 'GET', path: '/api/secure', query: {}, body: {} };

    filter.catch(new Error('Sensitive stack info'), createMockArgumentsHost(request, response));

    expect(response.status).toHaveBeenCalledWith(HttpStatus.INTERNAL_SERVER_ERROR);
    expect(response.json).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        message: 'Une erreur interne est survenue. Réessayez ou contactez le support avec l’identifiant indiqué.',
      }),
    );

    const metadata = asRecord(getSpyArg(errorSpy.mock.calls, 0, 1));
    expect(metadata['message']).toBe('Sensitive stack info');
    expect(metadata['statusCode']).toBe(HttpStatus.INTERNAL_SERVER_ERROR);
  });
});
