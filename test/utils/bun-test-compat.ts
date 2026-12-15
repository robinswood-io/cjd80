import type { ArgumentsHost } from '@nestjs/common';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import swc from '@swc/core';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import vm from 'node:vm';
import { expect, vi } from 'bun:test';
import type { StorageService } from '../../server/src/common/storage/storage.service';
import type { IStorage } from '../../server/storage';

const REPO_ROOT = path.resolve(import.meta.dirname, '..', '..');
const baseRequire = createRequire(import.meta.url);

export type IsolatedCjsModule = {
  id: string;
  filename: string;
  loaded: boolean;
  children: unknown[];
  paths: string[];
  exports: unknown;
};

type CompiledFn = (
  exports: Record<string, unknown>,
  requireFn: IsolatedRequire,
  moduleObj: IsolatedCjsModule,
  filename: string,
  dirname: string,
) => void;

export interface IsolatedRequire {
  (specifier: string): unknown;
  resolve: (specifier: string) => string;
  cache: Record<string, IsolatedCjsModule | undefined>;
  mockModule: (specifier: string, factory: () => unknown) => void;
  resetModules: () => void;
}

const compiledFnCache = new Map<string, CompiledFn>();

function isExistingFile(filePath: string): boolean {
  try {
    return existsSync(filePath) && statSync(filePath).isFile();
  } catch {
    return false;
  }
}

function resolveFileCandidate(absBase: string): string | null {
  const candidates: string[] = [];
  if (absBase.endsWith('.js')) {
    candidates.push(absBase, absBase.slice(0, -3) + '.ts', absBase.slice(0, -3) + '.tsx');
  } else if (/\.(?:ts|tsx|mjs|cjs|json)$/.test(absBase)) {
    candidates.push(absBase);
  } else {
    candidates.push(
      absBase,
      `${absBase}.ts`,
      `${absBase}.tsx`,
      `${absBase}.js`,
      path.join(absBase, 'index.ts'),
      path.join(absBase, 'index.tsx'),
      path.join(absBase, 'index.js'),
    );
  }
  for (const candidate of candidates) {
    if (isExistingFile(candidate)) {
      return candidate;
    }
  }
  return null;
}

function resolveFromDir(dir: string, specifier: string): string {
  if (specifier.startsWith('@/')) {
    const abs = path.resolve(REPO_ROOT, specifier.slice(2));
    const found = resolveFileCandidate(abs);
    if (found) return found;
  }
  if (specifier.startsWith('@shared/')) {
    const abs = path.resolve(REPO_ROOT, 'shared', specifier.slice(8));
    const found = resolveFileCandidate(abs);
    if (found) return found;
  }
  if (specifier.startsWith('@server/')) {
    const abs = path.resolve(REPO_ROOT, 'server', specifier.slice(8));
    const found = resolveFileCandidate(abs);
    if (found) return found;
  }
  if (specifier.startsWith('.') || path.isAbsolute(specifier)) {
    const abs = path.isAbsolute(specifier) ? specifier : path.resolve(dir, specifier);
    const found = resolveFileCandidate(abs);
    if (found) return found;
  }
  return baseRequire.resolve(specifier);
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function withEsModuleFlag(exportsValue: unknown): unknown {
  if (isPlainRecord(exportsValue) && 'default' in exportsValue && !('__esModule' in exportsValue)) {
    return { __esModule: true, ...exportsValue };
  }
  return exportsValue;
}

function compileTsModule(resolvedPath: string): CompiledFn {
  const cached = compiledFnCache.get(resolvedPath);
  if (cached) return cached;

  const source = readFileSync(resolvedPath, 'utf8');
  const isTsx = resolvedPath.endsWith('.tsx');
  const transformed = swc.transformSync(source, {
    filename: resolvedPath,
    jsc: {
      parser: {
        syntax: 'typescript',
        tsx: isTsx,
        decorators: true,
      },
      target: 'es2022',
      transform: {
        legacyDecorator: true,
        decoratorMetadata: true,
        react: {
          runtime: 'automatic',
        },
      },
    },
    module: {
      type: 'commonjs',
    },
  });
  const fn = vm.compileFunction(
    transformed.code,
    ['exports', 'require', 'module', '__filename', '__dirname'],
    { filename: resolvedPath },
  );
  const typedFn: CompiledFn = (exportsObj, reqFn, modObj, fname, dname) => {
    Reflect.apply(fn, undefined, [exportsObj, reqFn, modObj, fname, dname]);
  };
  compiledFnCache.set(resolvedPath, typedFn);
  return typedFn;
}

export function createIsolatedRequire(
  fromUrl: string,
  initialMocks?: Readonly<Record<string, () => unknown>>,
): IsolatedRequire {
  const baseDir = path.dirname(new URL(fromUrl).pathname);
  const localCache = new Map<string, IsolatedCjsModule>();
  const mockFactories = new Map<string, () => unknown>();

  if (initialMocks) {
    for (const [specifier, factory] of Object.entries(initialMocks)) {
      mockFactories.set(resolveFromDir(baseDir, specifier), factory);
    }
  }

  const cacheProxy: Record<string, IsolatedCjsModule | undefined> = new Proxy(
    {},
    {
      get(_target, prop) {
        return typeof prop === 'string' ? localCache.get(prop) : undefined;
      },
      set(_target, prop, value: IsolatedCjsModule | undefined) {
        if (typeof prop === 'string') {
          if (value === undefined) {
            localCache.delete(prop);
          } else {
            localCache.set(prop, value);
          }
        }
        return true;
      },
      deleteProperty(_target, prop) {
        if (typeof prop === 'string') {
          localCache.delete(prop);
        }
        return true;
      },
    },
  );

  const reqForDir = (dir: string): IsolatedRequire => {
    const loadModule = (specifier: string): unknown => {
      const resolved = resolveFromDir(dir, specifier);
      const cachedMod = localCache.get(resolved);
      if (cachedMod) {
        return withEsModuleFlag(cachedMod.exports);
      }

      const factory = mockFactories.get(resolved);
      if (factory) {
        const exportsVal = factory();
        const modObj: IsolatedCjsModule = {
          id: resolved,
          filename: resolved,
          loaded: true,
          children: [],
          paths: [],
          exports: exportsVal,
        };
        localCache.set(resolved, modObj);
        return withEsModuleFlag(exportsVal);
      }

      if (resolved.endsWith('.ts') || resolved.endsWith('.tsx')) {
        const exportsRecord: Record<string, unknown> = {};
        const modObj: IsolatedCjsModule = {
          id: resolved,
          filename: resolved,
          loaded: true,
          children: [],
          paths: [],
          exports: exportsRecord,
        };
        localCache.set(resolved, modObj);
        const compiled = compileTsModule(resolved);
        compiled(exportsRecord, reqForDir(path.dirname(resolved)), modObj, resolved, path.dirname(resolved));
        return modObj.exports;
      }

      return baseRequire(resolved);
    };

    const req = Object.assign(loadModule, {
      resolve: (specifier: string) => resolveFromDir(dir, specifier),
      cache: cacheProxy,
      mockModule: (specifier: string, factory: () => unknown) => {
        const resolved = resolveFromDir(dir, specifier);
        mockFactories.set(resolved, factory);
        localCache.delete(resolved);
      },
      resetModules: () => {
        localCache.clear();
      },
    });

    return req;
  };

  return reqForDir(baseDir);
}

type SavedGlobal = { existed: boolean; value: unknown };
const savedGlobals = new Map<string, SavedGlobal>();
const savedEnvs = new Map<string, string | undefined>();

export function stubGlobal(key: string, value: unknown): void {
  if (!savedGlobals.has(key)) {
    savedGlobals.set(key, {
      existed: Reflect.has(globalThis, key),
      value: Reflect.get(globalThis, key),
    });
  }
  Object.defineProperty(globalThis, key, {
    value,
    configurable: true,
    writable: true,
  });
}

export function unstubAllGlobals(): void {
  for (const [key, prev] of savedGlobals.entries()) {
    if (prev.existed) {
      Object.defineProperty(globalThis, key, {
        value: prev.value,
        configurable: true,
        writable: true,
      });
    } else {
      Reflect.deleteProperty(globalThis, key);
    }
  }
  savedGlobals.clear();
}

export function stubEnv(key: string, value: string | undefined): void {
  if (!savedEnvs.has(key)) {
    savedEnvs.set(key, process.env[key]);
  }
  if (value === undefined) {
    Reflect.deleteProperty(process.env, key);
  } else {
    process.env[key] = value;
  }
}

export function unstubAllEnvs(): void {
  for (const [key, prev] of savedEnvs.entries()) {
    if (prev === undefined) {
      Reflect.deleteProperty(process.env, key);
    } else {
      process.env[key] = prev;
    }
  }
  savedEnvs.clear();
}

export async function advanceTimersByTimeAsync(ms: number): Promise<void> {
  vi.advanceTimersByTime(ms);
  await Promise.resolve();
  await Promise.resolve();
}

export async function runAllTimersAsync(): Promise<void> {
  vi.runAllTimers();
  await Promise.resolve();
  await Promise.resolve();
}

type StorageServiceCtorModule = {
  StorageService: new () => StorageService;
};

export function createMockStorageService(
  overrides?: Partial<{ [K in keyof IStorage]: IStorage[K] }>,
): StorageService {
  const storageServiceMod: unknown = baseRequire('../../server/src/common/storage/storage.service.ts');
  if (!hasObjectKeys<StorageServiceCtorModule>(storageServiceMod, ['StorageService'])) {
    throw new Error('Failed to load StorageService module');
  }
  const storageService = new storageServiceMod.StorageService();
  if (overrides) {
    for (const [key, impl] of Object.entries(overrides)) {
      if (typeof impl === 'function' && key in storageService.storage) {
        Reflect.set(storageService.storage, key, impl);
      }
    }
  }
  return storageService;
}

export function createMockIStorage(
  overrides?: Partial<{ [K in keyof IStorage]: IStorage[K] }>,
): IStorage {
  return createMockStorageService(overrides).storage;
}

export function createStubbedStorageService(
  stubs: Readonly<Record<string, unknown>>,
): StorageService {
  const storageServiceMod: unknown = baseRequire('../../server/src/common/storage/storage.service.ts');
  if (!hasObjectKeys<StorageServiceCtorModule>(storageServiceMod, ['StorageService'])) {
    throw new Error('Failed to load StorageService module');
  }
  const storageService = new storageServiceMod.StorageService();
  for (const [key, impl] of Object.entries(stubs)) {
    Reflect.set(storageService.storage, key, impl);
  }
  return storageService;
}

export function loadIsolatedModule<T extends object>(
  req: IsolatedRequire,
  modulePath: string,
  requiredKeys: readonly (keyof T & string)[],
): T {
  const loaded = req(modulePath);
  if (!hasObjectKeys<T>(loaded, requiredKeys)) {
    throw new Error(`Failed to load isolated module ${modulePath} with keys: ${requiredKeys.join(', ')}`);
  }
  return loaded;
}

export function asRecord(value: unknown): Record<string, unknown> {
  if (!isPlainRecord(value)) {
    throw new Error(`Expected plain record, got ${typeof value}`);
  }
  return value;
}

export function createMockArgumentsHost(request: unknown, response: unknown): ArgumentsHost {
  const host = new ExecutionContextHost([request, response, undefined]);
  host.setType('http');
  return host;
}

function formatUnknownErrorMessage(caught: unknown): string {
  if (typeof caught === 'string') return caught;
  if (typeof caught === 'number' || typeof caught === 'boolean') return `${caught}`;
  if (isPlainRecord(caught) && typeof caught['message'] === 'string') {
    return caught['message'];
  }
  return JSON.stringify(caught) ?? 'Unknown rejection';
}

export async function expectRejection(
  promise: Promise<unknown>,
  expected?: string | RegExp | (new (...args: never[]) => Error),
): Promise<Error> {
  let rejected = false;
  let caught: unknown;
  try {
    await promise;
  } catch (error) {
    rejected = true;
    caught = error;
  }
  if (!rejected) {
    throw new Error('Expected promise to reject, but it resolved');
  }
  const err = caught instanceof Error ? caught : new Error(formatUnknownErrorMessage(caught));
  if (typeof expected === 'string') {
    if (!err.message.includes(expected)) {
      throw new Error(`Expected rejection message "${err.message}" to include "${expected}"`);
    }
  } else if (expected instanceof RegExp) {
    if (!expected.test(err.message)) {
      throw new Error(`Expected rejection message "${err.message}" to match ${expected}`);
    }
  } else if (typeof expected === 'function') {
    if (!(caught instanceof expected)) {
      throw new Error(`Expected rejection to be instance of ${expected.name}, got ${err.name}`);
    }
  }
  return err;
}

export function hasObjectKeys<T extends object>(
  value: unknown,
  requiredKeys: readonly (keyof T & string)[],
): value is T {
  if (!isPlainRecord(value)) return false;
  return requiredKeys.every((key) => key in value);
}

export function getPrivateProperty(target: object, propertyName: string): unknown {
  return Reflect.get(target, propertyName);
}

type SavedProperty = {
  target: object;
  key: string;
  existed: boolean;
  value: unknown;
};

const savedProperties: SavedProperty[] = [];

export function patchMethod(target: object, key: string, replacement: unknown): void {
  savedProperties.push({
    target,
    key,
    existed: Reflect.has(target, key),
    value: Reflect.get(target, key),
  });
  Reflect.set(target, key, replacement);
}

export function restorePatchedMethods(): void {
  while (savedProperties.length > 0) {
    const entry = savedProperties.pop();
    if (!entry) break;
    if (entry.existed) {
      Reflect.set(entry.target, entry.key, entry.value);
    } else {
      Reflect.deleteProperty(entry.target, entry.key);
    }
  }
}

export function getSpyArg(
  calls: readonly (readonly unknown[])[],
  callIndex = 0,
  argIndex = 0,
): unknown {
  return calls[callIndex]?.[argIndex];
}

export function asArray(value: unknown): readonly unknown[] {
  if (!Array.isArray(value)) {
    throw new Error('Expected array value');
  }
  return value;
}

export function toUnknownArray(value: unknown): readonly unknown[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value;
}

type AnyConstructor = new (...args: never[]) => unknown;

export function expectAny(ctor: AnyConstructor): unknown {
  const matcher: unknown = expect.any(ctor);
  return matcher;
}

export function expectAnything(): unknown {
  const matcher: unknown = expect.anything();
  return matcher;
}

export function expectObjectContaining(subset: object): unknown {
  const matcher: unknown = expect.objectContaining(subset);
  return matcher;
}

export function expectNotObjectContaining(subset: object): unknown {
  const matcher: unknown = expect.not.objectContaining(subset);
  return matcher;
}

export function expectArrayContaining(items: readonly unknown[]): unknown {
  const matcher: unknown = expect.arrayContaining(items);
  return matcher;
}

export function expectStringContaining(substring: string): unknown {
  const matcher: unknown = expect.stringContaining(substring);
  return matcher;
}

export function expectEqualUnknown(actual: unknown, expected: unknown): void {
  expect(actual).toEqual(expected);
}
