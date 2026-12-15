import { describe, expect, it } from 'bun:test';
import { ForbiddenException, UnauthorizedException, type ExecutionContext } from '@nestjs/common';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { AdminGuard } from './admin.guard';

type GuardUser = {
  id?: string;
  email?: string;
  role?: string;
};

type GuardRequest = {
  user?: GuardUser | undefined;
  isAuthenticated?: (() => boolean) | undefined;
};

function createExecutionContext(request: GuardRequest): ExecutionContext {
  const context = new ExecutionContextHost([request, {}, undefined]);
  context.setType('http');
  return context;
}

describe('AdminGuard', () => {
  const guard = new AdminGuard();

  it('allows access for authenticated super_admin', () => {
    const request: GuardRequest = {
      user: { id: '1', email: 'admin@example.com', role: 'super_admin' },
      isAuthenticated: () => true,
    };

    expect(guard.canActivate(createExecutionContext(request))).toBe(true);
  });

  it('allows access when isAuthenticated is missing but user has admin role', () => {
    const request: GuardRequest = {
      user: { id: '2', email: 'manager@example.com', role: 'ideas_manager' },
      isAuthenticated: undefined,
    };

    expect(guard.canActivate(createExecutionContext(request))).toBe(true);
  });

  it('denies access for authenticated non-admin role', () => {
    const request: GuardRequest = {
      user: { id: '3', email: 'reader@example.com', role: 'member' },
      isAuthenticated: () => true,
    };

    expect(() => guard.canActivate(createExecutionContext(request))).toThrow(ForbiddenException);
    expect(() => guard.canActivate(createExecutionContext(request))).toThrow('Admin access required');
  });

  it('denies access when user is missing', () => {
    const request: GuardRequest = {
      user: undefined,
      isAuthenticated: () => true,
    };

    expect(() => guard.canActivate(createExecutionContext(request))).toThrow(UnauthorizedException);
    expect(() => guard.canActivate(createExecutionContext(request))).toThrow('Authentication required');
  });

  it('denies access when isAuthenticated returns false even if user exists', () => {
    const request: GuardRequest = {
      user: { id: '4', email: 'admin2@example.com', role: 'super_admin' },
      isAuthenticated: () => false,
    };

    expect(() => guard.canActivate(createExecutionContext(request))).toThrow(UnauthorizedException);
  });

  it('denies role with different casing (SUPER_ADMIN)', () => {
    const request: GuardRequest = {
      user: { id: '5', email: 'caps@example.com', role: 'SUPER_ADMIN' },
      isAuthenticated: () => true,
    };

    expect(() => guard.canActivate(createExecutionContext(request))).toThrow(ForbiddenException);
  });

  it('denies when role is missing on authenticated user', () => {
    const request: GuardRequest = {
      user: { id: '6', email: 'norole@example.com' },
      isAuthenticated: () => true,
    };

    expect(() => guard.canActivate(createExecutionContext(request))).toThrow(ForbiddenException);
  });
});
