import { ExecutionContext } from '@nestjs/common';
import { ROUTE_ARGS_METADATA } from '@nestjs/common/constants';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { describe, expect, it } from 'bun:test';
import { asRecord, hasObjectKeys } from '../../../../test/utils/bun-test-compat';
import { User } from './user.decorator';

type RequestLike = { user?: unknown };
type UserDecoratorFactory = (
  data: string | undefined,
  ctx: ExecutionContext,
) => unknown;
type RouteParamMetadata = {
  factory?: UserDecoratorFactory;
};

const getUserDecoratorFactory = (): UserDecoratorFactory => {
  class TestController {
    test(@User('email') _user: unknown): void {}
  }

  const rawMetadata: unknown = Reflect.getMetadata(
    ROUTE_ARGS_METADATA,
    TestController,
    'test',
  );

  if (!rawMetadata || typeof rawMetadata !== 'object') {
    throw new Error('Missing route args metadata for @User decorator');
  }

  const metadata = asRecord(rawMetadata);
  const metadataKeys = Object.keys(metadata);
  const firstMetadataKey = metadataKeys[0];

  if (!firstMetadataKey) {
    throw new Error('No metadata key found for @User decorator');
  }

  const entry = metadata[firstMetadataKey];
  if (!hasObjectKeys<RouteParamMetadata>(entry, ['factory']) || typeof entry.factory !== 'function') {
    throw new Error('No factory found for @User decorator');
  }

  return entry.factory;
};

const createExecutionContext = (request: RequestLike): ExecutionContext => {
  const context = new ExecutionContextHost([request]);
  context.setType('http');
  return context;
};

const createMalformedExecutionContext = (): ExecutionContext => {
  const context = new ExecutionContextHost([]);
  Object.defineProperty(context, 'switchToHttp', {
    value: () => undefined,
  });
  return context;
};

describe('User decorator', () => {
  it('returns full user when no data key is provided', () => {
    const user = { id: 'u-1', email: 'user@example.com', role: 'admin' };
    const ctx = createExecutionContext({ user });
    const factory = getUserDecoratorFactory();

    const result = factory(undefined, ctx);

    expect(result).toEqual(user);
  });

  it('returns full user when empty data key is provided', () => {
    const user = { id: 'u-2', email: 'empty@example.com' };
    const ctx = createExecutionContext({ user });
    const factory = getUserDecoratorFactory();

    const result = factory('', ctx);

    expect(result).toEqual(user);
  });

  it('extracts a specific user property when data key exists', () => {
    const ctx = createExecutionContext({
      user: { id: 'u-3', email: 'extract@example.com' },
    });
    const factory = getUserDecoratorFactory();

    const result = factory('email', ctx);

    expect(result).toBe('extract@example.com');
  });

  it('returns undefined when requested property does not exist', () => {
    const ctx = createExecutionContext({
      user: { id: 'u-4' },
    });
    const factory = getUserDecoratorFactory();

    const result = factory('email', ctx);

    expect(result).toBeUndefined();
  });

  it('returns undefined when request has no user and a key is requested', () => {
    const ctx = createExecutionContext({});
    const factory = getUserDecoratorFactory();

    const result = factory('email', ctx);

    expect(result).toBeUndefined();
  });

  it('returns undefined when user is not an object and a key is requested', () => {
    const ctx = createExecutionContext({ user: 'not-an-object' });
    const factory = getUserDecoratorFactory();

    const result = factory('email', ctx);

    expect(result).toBeUndefined();
  });

  it('returns undefined when execution context is malformed', () => {
    const ctx = createMalformedExecutionContext();
    const factory = getUserDecoratorFactory();

    const result = factory('email', ctx);

    expect(result).toBeUndefined();
  });
});
