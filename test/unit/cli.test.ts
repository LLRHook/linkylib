import { expect, test } from 'vitest';
import { run } from '../../src/cli/run.ts';
import { VERSION } from '../../src/version.ts';

async function cli(...args: string[]) {
  let out = '';
  let err = '';
  const code = await run(args, {
    out: (text) => {
      out += text;
    },
    err: (text) => {
      err += text;
    },
  });
  return { code, out, err };
}

test('--version prints the version', async () => {
  expect(await cli('--version')).toEqual({ code: 0, out: `${VERSION}\n`, err: '' });
});

test('--help prints usage', async () => {
  const { code, out } = await cli('--help');
  expect(code).toBe(0);
  expect(out).toContain('Usage:');
});

test('no command is a usage error on standard error', async () => {
  const { code, out, err } = await cli();
  expect(code).toBe(2);
  expect(out).toBe('');
  expect(err).toContain('Usage:');
});
