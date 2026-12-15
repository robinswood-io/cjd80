import { HttpException, HttpStatus } from '@nestjs/common';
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

describe('http-exception.filter iteration 101', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    Reflect.deleteProperty(process.env, 'NODE_ENV');
  });

  it('préserve les champs non sensibles et les null imbriqués', () => {
    const errorSpy = vi.spyOn(logger, 'error').mockImplementation(() => logger);

    const filter = new HttpExceptionFilter();
    const response = createResponse();
    const request: RequestShape = {
      method: 'POST',
      path: '/api/tasks/search',
      query: { q: 'planning' },
      body: {
        details: {
          title: 'Roadmap',
          count: 2,
          nestedNull: null,
        },
      },
    };

    filter.catch(new HttpException('Bad request', HttpStatus.BAD_REQUEST), createMockArgumentsHost(request, response));

    const metadata = asRecord(getSpyArg(errorSpy.mock.calls, 0, 1));
    const body = asRecord(metadata['body']);
    const details = asRecord(body['details']);
    const query = asRecord(metadata['query']);

    expect(query['q']).toBe('planning');
    expect(details['title']).toBe('Roadmap');
    expect(details['count']).toBe(2);
    expect(details['nestedNull']).toBeNull();
  });
});
