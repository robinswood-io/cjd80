import * as esbuild from 'esbuild';

/**
 * @param {unknown} value
 * @returns {value is { esbuildDecorators: (opts: { tsconfig: string }) => esbuild.Plugin }}
 */
function hasEsbuildDecorators(value) {
  return (
    typeof value === 'object' &&
    value !== null &&
    'esbuildDecorators' in value &&
    typeof value.esbuildDecorators === 'function'
  );
}

const decoratorsPkg = '@anatine/esbuild-decorators';
/** @type {unknown} */
const decoratorsModule = await import(decoratorsPkg);
if (!hasEsbuildDecorators(decoratorsModule)) {
  throw new Error('Plugin @anatine/esbuild-decorators introuvable ou invalide');
}

await esbuild.build({
  entryPoints: ['server/src/main.ts'],
  bundle: true,
  platform: 'node',
  target: 'node20',
  format: 'esm',
  outfile: 'dist/server-bundle.mjs',
  tsconfig: 'tsconfig.server.json',
  packages: 'external',
  plugins: [
    decoratorsModule.esbuildDecorators({
      tsconfig: './tsconfig.server.json',
    }),
  ],
  external: [],
});

console.log('✅ Server bundle created: dist/server-bundle.mjs');

