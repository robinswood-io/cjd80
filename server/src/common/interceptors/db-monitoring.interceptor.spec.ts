import type { CallHandler, ExecutionContext } from '@nestjs/common';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { firstValueFrom, of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, spyOn, vi } from 'bun:test';
import {
  createIsolatedRequire,
  expectRejection,
  loadIsolatedModule,
  stubEnv,
  unstubAllEnvs,
} from '../../../../test/utils/bun-test-compat';
import type { DbMonitoringInterceptor as DbMonitoringInterceptorType } from './db-monitoring.interceptor';

type PoolStats = {
  idleCount: number;
  totalCount: number;
  waitingCount: number;
};

type MockRequest = {
  method: string;
  path: string;
};

const cjsRequire = createIsolatedRequire(import.meta.url);

const createExecutionContext = (request: MockRequest): ExecutionContext => {
  const context = new ExecutionContextHost([request, undefined, undefined]);
  context.setType('http');
  return context;
};

describe('DbMonitoringInterceptor', () => {
  let DbMonitoringInterceptorCtor: typeof DbMonitoringInterceptorType;
  let getPoolStatsMock: ReturnType<typeof vi.fn<() => PoolStats>>;

  beforeEach(() => {
    vi.clearAllMocks();
    cjsRequire.resetModules();

    getPoolStatsMock = vi.fn<() => PoolStats>(() => ({
      idleCount: 2,
      totalCount: 5,
      waitingCount: 1,
    }));

    cjsRequire.mockModule('../../../db', () => ({
      getPoolStats: getPoolStatsMock,
    }));

    DbMonitoringInterceptorCtor = loadIsolatedModule<{
      DbMonitoringInterceptor: typeof DbMonitoringInterceptorType;
    }>(cjsRequire, './db-monitoring.interceptor', ['DbMonitoringInterceptor']).DbMonitoringInterceptor;
  });

  afterEach(() => {
    unstubAllEnvs();
    vi.restoreAllMocks();
    cjsRequire.resetModules();
  });

  it('returns handler result and logs pool metrics in development on success', async () => {
    stubEnv('NODE_ENV', 'development');

    const logSpy = spyOn(console, 'log').mockImplementation(() => undefined);
    const warnSpy = spyOn(console, 'warn').mockImplementation(() => undefined);

    spyOn(Date, 'now').mockReturnValueOnce(1_000).mockReturnValueOnce(1_050);

    const interceptor = new DbMonitoringInterceptorCtor();
    const context = createExecutionContext({ method: 'GET', path: '/health' });

    const payload = { ok: true };
    const next: CallHandler = { handle: () => of(payload) };

    const result = await firstValueFrom(interceptor.intercept(context, next));

    expect(result).toEqual(payload);
    expect(getPoolStatsMock).toHaveBeenCalledTimes(1);
    expect(logSpy).toHaveBeenCalledTimes(1);
    expect(logSpy).toHaveBeenCalledWith(
      '[DB Monitor] Pool stats: 2/5 connexions (1 en attente)',
    );
    expect(warnSpy).not.toHaveBeenCalled();
  });

  it('warns on slow request in success path', async () => {
    stubEnv('NODE_ENV', 'production');

    const logSpy = spyOn(console, 'log').mockImplementation(() => undefined);
    const warnSpy = spyOn(console, 'warn').mockImplementation(() => undefined);

    spyOn(Date, 'now').mockReturnValueOnce(2_000).mockReturnValueOnce(3_120);

    const interceptor = new DbMonitoringInterceptorCtor();
    const context = createExecutionContext({ method: 'POST', path: '/api/orders' });
    const next: CallHandler = { handle: () => of({ created: true }) };

    await firstValueFrom(interceptor.intercept(context, next));

    expect(getPoolStatsMock).not.toHaveBeenCalled();
    expect(logSpy).not.toHaveBeenCalled();
    expect(warnSpy).toHaveBeenCalledTimes(1);
    expect(warnSpy).toHaveBeenCalledWith(
      '[DB Monitor] Requête lente détectée: POST /api/orders - 1120ms',
    );
  });

  it('propagates error and warns on slow request with error', async () => {
    stubEnv('NODE_ENV', 'production');

    const warnSpy = spyOn(console, 'warn').mockImplementation(() => undefined);

    spyOn(Date, 'now').mockReturnValueOnce(4_000).mockReturnValueOnce(5_250);

    const interceptor = new DbMonitoringInterceptorCtor();
    const context = createExecutionContext({ method: 'DELETE', path: '/api/orders/42' });

    const boom = new Error('db failed');
    const next: CallHandler = {
      handle: () => throwError(() => boom),
    };

    const caught = await expectRejection(firstValueFrom(interceptor.intercept(context, next)));
    expect(caught).toBe(boom);

    expect(warnSpy).toHaveBeenCalledTimes(1);
    expect(warnSpy).toHaveBeenCalledWith(
      '[DB Monitor] Requête lente avec erreur: DELETE /api/orders/42 - 1250ms',
    );
  });
});
