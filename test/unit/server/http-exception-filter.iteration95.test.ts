import { HttpException, HttpStatus } from '@nestjs/common';
import { afterEach, describe, expect, it, vi } from 'bun:test';

import { HttpExceptionFilter } from '../../../server/src/common/filters/http-exception.filter';
import { logger } from '../../../server/lib/logger';
import { asRecord, createMockArgumentsHost, stubEnv, unstubAllEnvs } from '../../utils/bun-test-compat';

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

describe('http-exception.filter iteration 95', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    unstubAllEnvs();
  });

  it('ne masque pas un HttpException non-500 en production', () => {
    stubEnv('NODE_ENV', 'production');
    vi.spyOn(logger, 'error').mockImplementation(() => logger);

    const filter = new HttpExceptionFilter();
    const response = createResponse();
    const request: RequestShape = { method: 'PATCH', path: '/api/tasks/1', query: {}, body: {} };

    filter.catch(new HttpException('La demande est invalide. Vérifiez les informations saisies.', HttpStatus.BAD_REQUEST), createMockArgumentsHost(request, response));

    expect(response.status).toHaveBeenCalledWith(HttpStatus.BAD_REQUEST);

    const payload = asRecord(response.json.mock.calls[0]?.[0]);
    expect(payload['message']).toBe('La demande est invalide. Vérifiez les informations saisies.');
    expect(payload['success']).toBe(false);
  });
});
