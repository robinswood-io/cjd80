import { afterEach, beforeEach, describe, expect, it, vi } from 'bun:test';
import { UnauthorizedException, type ExecutionContext } from '@nestjs/common';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import type { JwtAuthGuard as JwtAuthGuardType } from '../../../server/src/auth/guards/auth.guard';
import { createIsolatedRequire, loadIsolatedModule } from '../../utils/bun-test-compat';

type LoggerMock = {
  debug: ReturnType<typeof vi.fn>;
  warn: ReturnType<typeof vi.fn>;
  info: ReturnType<typeof vi.fn>;
  error: ReturnType<typeof vi.fn>;
};

const cjsRequire = createIsolatedRequire(import.meta.url);

type GuardModule = {
  JwtAuthGuard: new () => JwtAuthGuardType;
};

type GuardRequest = {
  headers: Record<string, string | undefined>;
  method: string;
  url: string;
  user?: { id?: string; email?: string } | undefined;
  isAuthenticated?: unknown;
  session?: {
    id?: string | number;
  } | undefined;
};

function createExecutionContext(request: GuardRequest): ExecutionContext {
  return new ExecutionContextHost([request, {}]);
}

function createRequest(overrides: Partial<GuardRequest> = {}): GuardRequest {
  return {
    headers: {},
    method: 'GET',
    url: '/auth/check',
    user: undefined,
    isAuthenticated: () => false,
    session: undefined,
    ...overrides,
  };
}

describe('auth session guard iteration 1 (JwtAuthGuard)', () => {
  let guard: JwtAuthGuardType;
  let loggerMock: LoggerMock;

  beforeEach(() => {
    vi.clearAllMocks();
    cjsRequire.resetModules();
    loggerMock = {
      debug: vi.fn(),
      warn: vi.fn(),
      info: vi.fn(),
      error: vi.fn(),
    };
    cjsRequire.mockModule('../../../server/lib/logger', () => ({ logger: loggerMock }));
    const { JwtAuthGuard } = loadIsolatedModule<GuardModule>(
      cjsRequire,
      '../../../server/src/auth/guards/auth.guard',
      ['JwtAuthGuard'],
    );
    guard = new JwtAuthGuard();
  });

  afterEach(() => {
    cjsRequire.resetModules();
  });

  it('allows request when isAuthenticated returns true', () => {
    const request = createRequest({
      isAuthenticated: () => true,
      user: undefined,
      session: { id: 'session-abcdef' },
      headers: { cookie: 'sid=abc' },
    });

    const result = guard.canActivate(createExecutionContext(request));

    expect(result).toBe(true);
    expect(loggerMock.debug).toHaveBeenCalledWith(
      '[AuthGuard] Request check',
      expect.objectContaining({
        isAuthenticated: true,
        hasUser: false,
        hasSession: true,
        hasCookie: true,
      }),
    );
  });

  it('allows request when user is present even if isAuthenticated is false', () => {
    const request = createRequest({
      isAuthenticated: () => false,
      user: { id: 'u-1', email: 'u1@example.com' },
      session: undefined,
    });

    const result = guard.canActivate(createExecutionContext(request));

    expect(result).toBe(true);
    expect(loggerMock.warn).not.toHaveBeenCalled();
  });

  it('denies request with UnauthorizedException when neither user nor auth flag exists', () => {
    const request = createRequest({
      isAuthenticated: () => false,
      user: undefined,
      session: undefined,
      headers: {},
    });

    expect(() => guard.canActivate(createExecutionContext(request))).toThrow(UnauthorizedException);
    expect(() => guard.canActivate(createExecutionContext(request))).toThrow('Authentication required');
    expect(loggerMock.warn).toHaveBeenCalledWith(
      '[AuthGuard] Rejected - not authenticated',
      expect.objectContaining({
        method: 'GET',
        url: '/auth/check',
        hasSession: false,
        hasCookie: false,
        sessionId: 'none',
      }),
    );
  });

  it('propagates internal error thrown by isAuthenticated callback', () => {
    const request = createRequest({
      isAuthenticated: () => {
        throw new Error('session store unavailable');
      },
      user: undefined,
    });

    expect(() => guard.canActivate(createExecutionContext(request))).toThrow('session store unavailable');
  });

  it('throws when session id is malformed (non-string id without substring)', () => {
    const request = createRequest({
      isAuthenticated: () => false,
      user: undefined,
      session: { id: 12345 },
      headers: { cookie: 'sid=broken' },
    });

    expect(() => guard.canActivate(createExecutionContext(request))).toThrow();
  });
});
