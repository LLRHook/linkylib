import { defineConfig } from 'tsdown';

export default defineConfig({
  entry: {
    index: 'src/index.ts',
    check: 'src/check/index.ts',
    share: 'src/share/index.ts',
    react: 'src/adapters/react.ts',
    next: 'src/adapters/next.ts',
    cli: 'src/cli/main.ts',
  },
  format: 'esm',
  platform: 'neutral',
  target: 'es2023',
  dts: {
    entry: [
      'src/index.ts',
      'src/check/index.ts',
      'src/share/index.ts',
      'src/adapters/react.ts',
      'src/adapters/next.ts',
    ],
  },
  outExtensions: () => ({ js: '.js', dts: '.d.ts' }),
  deps: {
    neverBundle: [/^node:/, /^react$/, /^next$/],
    onlyBundle: ['entities', 'htmlparser2', 'image-size'],
  },
  clean: true,
});
