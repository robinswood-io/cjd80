import type * as matchers from '@testing-library/jest-dom/matchers';

type JestDomMatchers = {
  [K in keyof typeof matchers as string extends K ? never : K]: (typeof matchers)[K] extends (
    ...args: [unknown, ...infer Rest]
  ) => unknown
    ? (...args: Rest) => void
    : never;
};

declare module 'bun:test' {
  interface Matchers extends JestDomMatchers {}
}
