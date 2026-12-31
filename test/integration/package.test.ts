import { execFile, spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { promisify } from 'node:util';
import { expect, test } from 'vitest';
import pkg from '../../package.json' with { type: 'json' };

const exec = promisify(execFile);
const dist = new URL('../../dist/', import.meta.url);

test('the built command runs', async () => {
  const { stdout } = await exec(process.execPath, ['dist/cli.js', '--version']);
  expect(stdout.trim()).toBe(pkg.version);
});

test('the package loads with import and with require', async () => {
  const entry = new URL('index.js', dist).href;
  const imported = await import(/* @vite-ignore */ entry);
  const required = createRequire(import.meta.url)('../../dist/index.js');
  expect(imported.VERSION).toBe(pkg.version);
  expect(required.VERSION).toBe(pkg.version);
});

test('the package has no runtime dependencies', () => {
  expect(pkg).not.toHaveProperty('dependencies');
});

test('the Node package exports one PreviewError class across import and require (NFR-015)', async () => {
  const esm = await exec(process.execPath, [
    '--input-type=module',
    '--eval',
    `import { createRequire } from 'node:module';
    import { PreviewError } from 'linkylib';
    import assert from 'node:assert/strict';
    const { preview } = createRequire(import.meta.url)('linkylib');
    assert.throws(() => preview({ kind: 'generic', url: 'https://example.org/' }, { strict: true }), PreviewError);`,
  ]);
  expect(esm.stdout).toBe('');
});

test('every bundled package is listed with its licence', () => {
  const bundled = new Set<string>();
  for (const file of readdirSync(dist).filter((name) => name.endsWith('.js'))) {
    const code = readFileSync(new URL(file, dist), 'utf8');
    for (const [, name] of code.matchAll(/^\/\/ (?:#region )?node_modules\/((?:@[^/\s]+\/)?[^/\s]+)/gm))
      bundled.add(name as string);
  }
  expect(bundled).toContain('htmlparser2');
  const list = new URL('../../THIRD-PARTY-LICENSES.md', import.meta.url);
  const text = existsSync(list) ? readFileSync(list, 'utf8') : '';
  for (const name of bundled) expect(text).toContain(`## ${name} `);
});

const readme = readFileSync(new URL('../README.md', dist), 'utf8').replaceAll('\r\n', '\n');
const example = /```js\n([\s\S]*?)```/.exec(readme)?.[1] ?? '';

test('the README example runs as written and fits in ten lines', async () => {
  expect(example.trim().split('\n').filter(Boolean).length).toBeLessThanOrEqual(10);
  const { stdout } = await exec(process.execPath, ['--input-type=module', '--eval', example]);
  expect(stdout).toContain('og:title');
  expect(stdout).toContain('discord:component-embed');
});

test('the README pipeline checks its generated page offline with no findings', async () => {
  const command = /^node example\.mjs \| npx linkylib (check - --url \S+ --strict)$/m.exec(readme);
  expect(command).not.toBeNull();
  const { stdout } = await exec(process.execPath, ['--input-type=module', '--eval', example]);
  expect(stdout).toContain('<!doctype html>');
  const args = command?.[1]?.split(' ') ?? [];
  const result = spawnSync(process.execPath, ['dist/cli.js', ...args, '--json'], {
    input: stdout,
    encoding: 'utf8',
  });
  expect(result).toMatchObject({ status: 0, stderr: '' });
  expect(JSON.parse(result.stdout)).toMatchObject({ url: args[3], seen: { card: true }, findings: [] });
  expect(stdout).toContain(`property="og:url" content="${args[3]}"`);
});
