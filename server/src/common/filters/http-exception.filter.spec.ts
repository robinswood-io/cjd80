import { HttpException, HttpStatus } from '@nestjs/common';
import { afterEach, beforeEach, describe, expect, it, vi } from 'bun:test';
import {
  asRecord,
  createIsolatedRequire,
  createMockArgumentsHost,
  getSpyArg,
  loadIsolatedModule,
} from '../../../../test/utils/bun-test-compat';
import type { HttpExceptionFilter as HttpExceptionFilterType } from './http-exception.filter';

const cjsRequire = createIsolatedRequire(import.meta.url);

describe('HttpExceptionFilter', () => {
  let HttpExceptionFilterCtor: typeof HttpExceptionFilterType;

  beforeEach(() => {
    vi.clearAllMocks();
    cjsRequire.resetModules();

    cjsRequire.mockModule('../../../lib/logger', () => ({ logger: { error: vi.fn() } }));
    cjsRequire.mockModule('nanoid', () => ({ nanoid: () => 'test-correlation-id' }));

    HttpExceptionFilterCtor = loadIsolatedModule<{ HttpExceptionFilter: typeof HttpExceptionFilterType }>(
      cjsRequire,
      './http-exception.filter',
      ['HttpExceptionFilter'],
    ).HttpExceptionFilter;
  });

  afterEach(() => {
    cjsRequire.resetModules();
  });

  function invoke(path: string, exception: unknown, headers: Record<string, string> = {}) {
    const json = vi.fn();
    const response = { status: vi.fn().mockReturnValue({ json }), json };
    const request = { method: 'GET', path, query: {}, body: {}, headers };
    const host = createMockArgumentsHost(request, response);
    new HttpExceptionFilterCtor().catch(exception, host);
    return asRecord(getSpyArg(json.mock.calls, 0, 0));
  }

  it('retourne code stable, message français et corrélation', () => {
    const payload = invoke('/api/loans', new HttpException('validation', HttpStatus.BAD_REQUEST));
    expect(payload).toEqual({
      success: false,
      code: 'LOANS_OPERATION_FAILED_REQUEST_INVALID',
      message: 'La demande est invalide. Vérifiez les informations saisies.',
      correlationId: 'test-correlation-id',
      errorId: 'test-correlation-id',
    });
  });

  it.each(['/api/loans', '/api/branding', '/api/forms', '/api/admin/finance'])(
    'ne divulgue aucun détail technique pour %s',
    (path) => {
      const secret =
        'postgresql://user:password@db/private token=abcdefghijklmnopqrstuvwxyz012345 /srv/storage/private Error: stack';
      const payload = invoke(path, new Error(secret));
      const serialized = JSON.stringify(payload);
      expect(serialized).not.toContain('postgresql');
      expect(serialized).not.toContain('/srv/');
      expect(serialized).not.toContain('stack');
      expect(serialized).not.toContain('abcdefghijklmnopqrstuvwxyz012345');
      expect(serialized).toContain('correlationId');
    },
  );

  it('réutilise uniquement un identifiant de corrélation valide', () => {
    expect(
      invoke('/api/forms', new Error('x'), { 'x-correlation-id': 'request-123456' })['correlationId'],
    ).toBe('request-123456');
  });
});
