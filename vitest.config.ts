import { defineConfig, type ViteUserConfig } from 'vitest/config';

const project = (name: string, testTimeout = 5_000) => ({
  test: { name, include: [`test/${name}/**/*.test.ts`], testTimeout },
});

const config: ViteUserConfig = defineConfig({
  test: {
    projects: [project('unit'), project('property', 60_000), project('integration', 30_000)],
    coverage: { provider: 'v8', include: ['src/**'], exclude: ['src/cli/main.ts'] },
  },
});
export default config;
