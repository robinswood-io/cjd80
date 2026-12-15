import { afterEach, describe, expect, it, vi } from 'bun:test';

import { HttpExceptionFilter } from '../../../server/src/common/filters/http-exception.filter';
import { logger } from '../../../server/lib/logger';
import { ApiError } from '../../../shared/errors';
import { asRecord, createMockArgumentsHost } from '../../utils/bun-test-compat';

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

describe('http-exception.filter iteration 93', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    Reflect.deleteProperty(process.env, 'NODE_ENV');
  });

  it('ajoute un code stable quand ApiError.code est absent', () => {
    vi.spyOn(logger, 'error').mockImplementation(() => logger);

    const filter = new HttpExceptionFilter();
    const response = createResponse();
    const request: RequestShape = { method: 'PUT', path: '/api/tasks/1', query: {}, body: {} };

    filter.catch(new ApiError(409, 'Cette action est en conflit avec les données existantes. Actualisez puis réessayez.'), createMockArgumentsHost(request, response));

    expect(response.status).toHaveBeenCalledWith(409);

    const payload = asRecord(response.json.mock.calls[0]?.[0]);
    expect(payload).toMatchObject({ success: false, message: 'Cette action est en conflit avec les données existantes. Actualisez puis réessayez.' });
    expect(payload).toHaveProperty('code', 'RESOURCE_CONFLICT');
    expect(typeof payload['errorId']).toBe('string');
  });
});
