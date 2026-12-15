import { afterEach, beforeAll, expect } from 'bun:test';
import { GlobalRegistrator } from '@happy-dom/global-registrator';

if (typeof document === 'undefined') {
  GlobalRegistrator.register();
}

const matchers = await import('@testing-library/jest-dom/matchers');
const { cleanup } = await import('@testing-library/react');

if (!process.env['DATABASE_URL']) {
  process.env['DATABASE_URL'] = 'postgresql://test:test@localhost:5432/test_db';
}

type MatcherFn = (
  expected: unknown,
  ...args: unknown[]
) => { pass: boolean; message: () => string };

const registeredMatchers: Record<string, MatcherFn> = Object.fromEntries(
  Object.entries(matchers).filter(
    (entry): entry is [string, MatcherFn] => typeof entry[1] === 'function',
  ),
);

expect.extend(registeredMatchers);

beforeAll(() => {
  if (!process.env['DATABASE_URL']) {
    process.env['DATABASE_URL'] = 'postgresql://test:test@localhost:5432/test_db';
  }
});

const originalError = console.error;
beforeAll(() => {
  console.error = (...args: unknown[]) => {
    const first = args[0];
    const text = typeof first === 'string' ? first : first instanceof Error ? first.message : '';
    if (text.includes('DATABASE_URL') || text.includes('database')) {
      return;
    }
    originalError.call(console, ...args);
  };
});

afterEach(() => {
  if (typeof document !== 'undefined') {
    cleanup();
  }
});
