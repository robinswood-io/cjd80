import { afterEach, beforeEach, describe, expect, it, vi } from 'bun:test';
import {
  apiRequest,
  getQueryFn,
  invalidateAndRefetch,
  queryClient,
} from '@/lib/queryClient';
import {
  asRecord,
  expectRejection,
  getSpyArg,
  stubGlobal,
  unstubAllGlobals,
} from '../../utils/bun-test-compat';

const mockFetch = vi.fn();

describe('lib/queryClient', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    stubGlobal('fetch', mockFetch);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    unstubAllGlobals();
  });

  it('apiRequest returns response on success', async () => {
    const response = new Response('', { status: 200, statusText: 'OK' });
    mockFetch.mockResolvedValueOnce(response);

    const result = await apiRequest('POST', '/api/auth/login', { email: 'a@b.c' });

    expect(result).toBe(response);
    const options = asRecord(getSpyArg(mockFetch.mock.calls, 0, 1));
    expect(options['credentials']).toBe('include');
    expect(options['headers']).toEqual({ 'Content-Type': 'application/json' });
    expect(options['body']).toBe(JSON.stringify({ email: 'a@b.c' }));
  });

  it('apiRequest throws formatted error on failure', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 403,
      statusText: 'Forbidden',
      text: async () => 'Access denied',
    });

    await expectRejection(apiRequest('GET', '/api/admin'), '403: Access denied');
  });

  it('getQueryFn returns null on 401 when configured with returnNull', async () => {
    const queryFn = getQueryFn<{ id: string } | null>({ on401: 'returnNull' });
    mockFetch.mockResolvedValueOnce({
      status: 401,
      ok: false,
      text: async () => '',
    });

    const result = await queryFn({
      queryKey: ['/api/auth/user'],
      client: queryClient,
      signal: new AbortController().signal,
      meta: undefined,
    });
    expect(result).toBeNull();
  });

  it('getQueryFn unwraps backend envelope data on success', async () => {
    const queryFn = getQueryFn<{ id: string }>({ on401: 'throw' });
    mockFetch.mockResolvedValueOnce({
      status: 200,
      ok: true,
      text: async () => '',
      json: async () => ({ success: true, data: { id: 'u-1' } }),
    });

    const result = await queryFn({
      queryKey: ['/api/auth/user'],
      client: queryClient,
      signal: new AbortController().signal,
      meta: undefined,
    });
    expect(result).toEqual({ id: 'u-1' });
  });

  it('queryClient exposes retries config for queries and mutations', () => {
    const defaults = queryClient.getDefaultOptions();

    expect(defaults.queries?.retry).toBe(2);
    expect(defaults.mutations?.retry).toBe(1);

    const retryDelay = defaults.queries?.retryDelay;
    expect(typeof retryDelay).toBe('function');

    if (typeof retryDelay === 'function') {
      const dummyErr = new Error('retry');
      expect(retryDelay(0, dummyErr)).toBe(1000);
      expect(retryDelay(2, dummyErr)).toBe(4000);
      expect(retryDelay(10, dummyErr)).toBe(30000);
    }
  });

  it('invalidateAndRefetch invalidates then refetches target query key', () => {
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries').mockResolvedValue(undefined);
    const refetchSpy = vi.spyOn(queryClient, 'refetchQueries').mockResolvedValue(undefined);

    invalidateAndRefetch(['/api/loan-items']);

    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['/api/loan-items'] });
    expect(refetchSpy).toHaveBeenCalledWith({ queryKey: ['/api/loan-items'] });
  });
});
