import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { expect, test } from 'vitest';
import { preview } from '../../src/index.ts';
import { FULL } from '../samples.ts';

const render = (input: string, ...args: string[]) =>
  spawnSync(process.execPath, ['dist/cli.js', 'render', ...args], { input, encoding: 'utf8' });

test('the built command renders standard input (FR-029)', () => {
  const html = render(JSON.stringify(FULL));
  expect(html).toMatchObject({ status: 0, stdout: `${preview(FULL).html}\n`, stderr: '' });
  const tags = render(JSON.stringify(FULL), '--tags');
  expect(tags.status).toBe(0);
  expect(JSON.parse(tags.stdout)).toEqual(preview(FULL).tags);
});

test('the built command tells unusable from invalid input (API-006)', () => {
  expect(render(JSON.stringify({ ...FULL, url: 'nope' }))).toMatchObject({ status: 1, stdout: '' });
  expect(render('{}')).toMatchObject({ status: 2, stdout: '', stderr: 'input.kind is missing.\n' });
  expect(render('')).toMatchObject({ status: 2, stdout: '' });
});

test('the package exports the schema (IR-004)', () => {
  const file = createRequire(import.meta.url).resolve('linkylib/schema');
  const own = new URL('../../preview.schema.json', import.meta.url);
  expect(readFileSync(file, 'utf8')).toBe(readFileSync(own, 'utf8'));
});
