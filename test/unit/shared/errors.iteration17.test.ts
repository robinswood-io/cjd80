import { afterEach, beforeEach, describe, expect, it, vi } from 'bun:test';
import { createIsolatedRequire, hasObjectKeys, patchMethod, restorePatchedMethods } from '../../utils/bun-test-compat';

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

describe('shared/errors.js - iteration 17', () => {

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    restorePatchedMethods();
  });

  it('keeps subclass instance name as "ApiError" because base constructor overrides it', () => {
    const { NotFoundError, UnauthorizedError } = loadErrorsModule();

    const notFound = new NotFoundError();
    const unauthorized = new UnauthorizedError();

    expect(notFound.name).toBe('ApiError');
    expect(unauthorized.name).toBe('ApiError');
  });

  it('does not apply fallback for custom ApiError status values (0 and undefined)', () => {
    const { ApiError } = loadErrorsModule();

    const zeroStatusError = new ApiError(0, 'zero status', 'ZERO_STATUS');
    const undefinedStatusError: unknown = Reflect.construct(ApiError, [
      undefined,
      'undefined status',
      'UNDEFINED_STATUS',
    ]);

    expect(zeroStatusError.status).toBe(0);
    expect(undefinedStatusError instanceof ApiError ? undefinedStatusError.status : 'bad').toBeUndefined();
  });

  it('uses default subclass code when explicit undefined is passed', () => {
    const { ForbiddenError } = loadErrorsModule();

    const error = new ForbiddenError('No rights', undefined);

    expect(error.code).toBe('FORBIDDEN');
  });

  it('preserves truthy non-string code values as-is at runtime', () => {
    const { InternalServerError } = loadErrorsModule();

    const runtimeCode = { key: 'INTERNAL_OBJECT_CODE' };
    const error: unknown = Reflect.construct(InternalServerError, ['Failure', runtimeCode]);

    expect(Object.is(error instanceof InternalServerError ? error.code : null, runtimeCode)).toBe(true);
  });

  it('lets captureStackTrace override the stack when provided', () => {
    const captureSpy = vi.fn<CaptureStackTraceFn>((targetObject) => {
      Reflect.set(targetObject, 'stack', 'captured-stack');
    });
    patchMethod(Error, 'captureStackTrace', captureSpy);

    const { BadRequestError } = loadErrorsModule();
    const error = new BadRequestError('Payload issue');

    expect(captureSpy).toHaveBeenCalledTimes(1);
    expect(error.stack).toBe('captured-stack');
  });

  it('keeps a regular Error stack when captureStackTrace is unavailable', () => {
    patchMethod(Error, 'captureStackTrace', undefined);

    const { ApiError } = loadErrorsModule();
    const error = new ApiError(500, 'stack fallback check', 'STACK_FALLBACK');

    expect(typeof error.stack).toBe('string');
    expect(error.stack).toContain('stack fallback check');
  });

  it('propagates errors thrown by captureStackTrace implementation', () => {
    const captureFailure = new Error('capture failed');
    const captureSpy = vi.fn<CaptureStackTraceFn>(() => {
      throw captureFailure;
    });
    patchMethod(Error, 'captureStackTrace', captureSpy);

    const { ApiError } = loadErrorsModule();

    expect(() => new ApiError(500, 'boom', 'CAPTURE_FAIL')).toThrow(captureFailure);
  });
});
