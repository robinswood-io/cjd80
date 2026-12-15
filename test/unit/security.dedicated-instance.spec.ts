import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, spyOn, vi } from 'bun:test';
import { ForbiddenException, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { PermissionGuard } from '../../server/src/auth/guards/permission.guard';
import { ADMIN_ROLES, members, memberGroups } from '../../shared/schema';

const handler = function handler(): void {};

function createHttpExecutionContext(request: Record<string, unknown>): ExecutionContext {
  const context = new ExecutionContextHost([request, undefined, undefined], undefined, handler);
  context.setType('http');
  return context;
}

const guard = (): PermissionGuard => {
  const reflector = new Reflector();
  spyOn(reflector, 'get').mockReturnValue('admin.view');
  return new PermissionGuard(reflector);
};

describe('Dedicated instance authorization contract', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('retains existing role access without requiring or injecting an organization', () => {
    const request = { user: { role: ADMIN_ROLES.EVENTS_MANAGER }, path: '/api/admin/members', query: {}, body: {} };
    expect(guard().canActivate(createHttpExecutionContext(request))).toBe(true);
    expect(request.query).toEqual({});
    expect(request.body).toEqual({});
  });
  it('still rejects missing authentication', () => {
    expect(() => guard().canActivate(createHttpExecutionContext({}))).toThrow(ForbiddenException);
  });

  it('documents the dedicated instance and database deployment contract in README', () => {
    const readme = readFileSync('README.md', 'utf8');
    expect(readme).toContain('instance et base de données dédiées par client');
    expect(readme).toContain('pas d’hébergement de clients indépendants dans une même base');
    expect(readme).not.toContain('Architecture multi-tenant');
    expect(readme).not.toContain('Plateforme collaborative multi-tenant');
  });

  it('does not introduce unrequested member/group database columns', () => {
    expect(members).not.toHaveProperty('organizationId');
    expect(memberGroups).not.toHaveProperty('organizationId');
  });
});
