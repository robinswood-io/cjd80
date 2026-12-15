import { afterEach, beforeEach, describe, expect, it, vi } from 'bun:test';
import {
  createIsolatedRequire,
  hasObjectKeys,
  patchMethod,
  restorePatchedMethods,
} from '../../utils/bun-test-compat';

type ErrorsModule = typeof import('../../../shared/errors');

type CaptureStackTraceFn = (targetObject: object, constructorOpt?: Function) => void;

const cjsRequire = createIsolatedRequire(import.meta.url);
const errorsModulePath = cjsRequire.resolve('../../../shared/errors.ts');

function loadErrorsModule(): ErrorsModule {
  delete cjsRequire.cache[errorsModulePath];
  const loaded = cjsRequire(errorsModulePath);
  if (!hasObjectKeys<ErrorsModule>(loaded, ['ApiError', 'NotFoundError'])) {
    throw new Error('Failed to load shared/errors module');
  }
  return loaded;
}

describe('shared/errors.ts - iteration 16', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    restorePatchedMethods();
  });

  it('uses subclass constructor when captureStackTrace is invoked from ApiError', () => {
    const captureSpy = vi.fn<CaptureStackTraceFn>();
    patchMethod(Error, 'captureStackTrace', captureSpy);

    const { ForbiddenError } = loadErrorsModule();
    const error = new ForbiddenError('Denied');

    expect(captureSpy).toHaveBeenCalledTimes(1);
    expect(captureSpy).toHaveBeenCalledWith(error, ForbiddenError);
  });

  it('falls back to default codes when null is provided to constructors', () => {
    const { NotFoundError, UnauthorizedError } = loadErrorsModule();

    const notFound: unknown = Reflect.construct(NotFoundError, ['Missing', null]);
    const unauthorized: unknown = Reflect.construct(UnauthorizedError, ['Auth required', null]);

    expect(notFound instanceof NotFoundError ? notFound.code : null).toBe('NOT_FOUND');
    expect(unauthorized instanceof UnauthorizedError ? unauthorized.code : null).toBe('UNAUTHORIZED');
  });

  it('falls back to default codes when falsey non-string values are provided', () => {
    const { BadRequestError, InternalServerError } = loadErrorsModule();

    const badRequest: unknown = Reflect.construct(BadRequestError, ['Invalid body', false]);
    const internal: unknown = Reflect.construct(InternalServerError, ['Unexpected', 0]);

    expect(badRequest instanceof BadRequestError ? badRequest.code : null).toBe('BAD_REQUEST');
    expect(
      internal instanceof InternalServerError ? internal.code : null,
    ).toBe('INTERNAL_SERVER_ERROR');
  });

  it('keeps truthy custom codes as-is, including uncommon string values', () => {
    const { ForbiddenError, InternalServerError } = loadErrorsModule();

    const forbidden = new ForbiddenError('Denied', '0');
    const internal = new InternalServerError('Crashed', '   ');

    expect(forbidden.code).toBe('0');
    expect(internal.code).toBe('   ');
  });
});
