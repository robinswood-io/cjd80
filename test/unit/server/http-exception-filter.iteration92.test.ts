import { afterEach, describe, expect, it, vi } from 'bun:test';

import { HttpExceptionFilter } from '../../../server/src/common/filters/http-exception.filter';
import { logger } from '../../../server/lib/logger';
import { ApiError } from '../../../shared/errors';
import { asRecord, createMockArgumentsHost, getSpyArg } from '../../utils/bun-test-compat';

type RequestShape = {
  method: string;
  path: string;
  query: unknown;
  body: unknown;
  user?: { email?: string };
};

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

describe('http-exception.filter iteration 92', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    Reflect.deleteProperty(process.env, 'NODE_ENV');
  });

  it('retourne status/code/message pour ApiError avec code', () => {
    const errorSpy = vi.spyOn(logger, 'error').mockImplementation(() => logger);
    const filter = new HttpExceptionFilter();
    const response = createResponse();
    const request: RequestShape = {
      method: 'POST',
      path: '/api/tasks',
      query: {},
      body: { title: 'task' },
      user: { email: 'owner@example.com' },
    };

    filter.catch(new ApiError(422, 'Une erreur interne est survenue. Réessayez ou contactez le support avec l’identifiant indiqué.', 'VALIDATION_FAILED'), createMockArgumentsHost(request, response));

    expect(response.status).toHaveBeenCalledWith(422);

    const payload = asRecord(response.json.mock.calls[0]?.[0]);
    expect(payload).toMatchObject({
      success: false,
      message: 'Une erreur interne est survenue. Réessayez ou contactez le support avec l’identifiant indiqué.',
      code: 'VALIDATION_FAILED',
    });
    expect(typeof payload['errorId']).toBe('string');

    const metadata = asRecord(getSpyArg(errorSpy.mock.calls, 0, 1));
    expect(metadata['statusCode']).toBe(422);
    expect(metadata['errorName']).toBe('ApiError');
    expect(metadata['message']).toBe('Une erreur interne est survenue. Réessayez ou contactez le support avec l’identifiant indiqué.');
  });
});
