import { afterEach, beforeEach, describe, expect, it, vi } from 'bun:test';
import { api, ApiError } from '@/lib/api/client';
import {
  asRecord,
  expectEqualUnknown,
  expectObjectContaining,
  expectRejection,
  getSpyArg,
  stubGlobal,
  unstubAllGlobals,
} from '../../utils/bun-test-compat';

const mockFetch = vi.fn();

describe('lib/api/client', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    stubGlobal('fetch', mockFetch);
  });

  afterEach(() => {
    unstubAllGlobals();
  });

  it('builds GET query params and filters empty values', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      text: async () => JSON.stringify({ success: true }),
    });

    const result = await api.get<{ success: boolean }>('/api/items', {
      page: 2,
      limit: 10,
      search: '',
      active: true,
      ignored: undefined,
    });

    expect(result).toEqual({ success: true });
    const url = getSpyArg(mockFetch.mock.calls, 0, 0);
    const options = asRecord(getSpyArg(mockFetch.mock.calls, 0, 1));
    expect(url).toBe('/api/items?page=2&limit=10&active=true');
    expect(options['credentials']).toBe('include');
  });

  it('returns empty object for empty response payload', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      text: async () => '',
    });

    const result = await api.delete<Record<string, never>>('/api/items/1');
    expect(result).toEqual({});
  });

  it('throws ApiError with json message when response is not ok', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 400,
      statusText: 'Bad Request',
      json: async () => ({ message: 'Validation failed' }),
    });

    const err = await expectRejection(api.post('/api/items', { label: 'X' }), ApiError);
    expect(err).toMatchObject({
      name: 'ApiError',
      message: 'Validation failed',
      status: 400,
    });
  });

  it('throws ApiError with statusText fallback when json parsing fails', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 500,
      statusText: 'Server Error',
      json: async () => {
        throw new Error('Invalid JSON');
      },
      text: async () => 'Raw internal error',
    });

    const err = await expectRejection(api.get('/api/fail'), ApiError);
    expectEqualUnknown(
      err,
      expectObjectContaining({
        message: 'Server Error',
        status: 500,
        data: 'Raw internal error',
      }),
    );
  });

  it('throws ApiError with statusText when json payload has no message', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 422,
      statusText: 'Unprocessable Entity',
      json: async () => ({ errors: ['invalid'] }),
    });

    const err = await expectRejection(api.post('/api/items', { label: '' }), ApiError);
    expectEqualUnknown(
      err,
      expectObjectContaining({
        message: 'Unprocessable Entity',
        status: 422,
        data: { errors: ['invalid'] },
      }),
    );
  });

  it('throws ApiError with statusText when json payload is null', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 404,
      statusText: 'Not Found',
      json: async () => null,
    });

    const err = await expectRejection(api.get('/api/missing'), ApiError);
    expectEqualUnknown(
      err,
      expectObjectContaining({
        message: 'Not Found',
        status: 404,
        data: null,
      }),
    );
  });

  it('propagates fetch/network errors before receiving an HTTP response', async () => {
    const networkError = new Error('Network unavailable');
    mockFetch.mockRejectedValueOnce(networkError);

    const err = await expectRejection(api.get('/api/items'), 'Network unavailable');
    expect(err).toBe(networkError);
  });

  it('throws when successful response body is invalid JSON', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      text: async () => '{invalid-json',
    });

    await expectRejection(api.get('/api/items'), SyntaxError);
  });

  it('sends JSON content-type and body on post', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      text: async () => JSON.stringify({ id: '42' }),
    });

    await api.post('/api/items', { label: 'Created' });

    const options = asRecord(getSpyArg(mockFetch.mock.calls, 0, 1));
    expect(options['method']).toBe('POST');
    expect(options['headers']).toEqual({ 'Content-Type': 'application/json' });
    expect(options['body']).toBe(JSON.stringify({ label: 'Created' }));
  });
});
