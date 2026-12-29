import * as fc from 'fast-check';
import { expect, test } from 'vitest';
import { run } from '../../src/cli/run.ts';

test('unknown commands always exit with 2', async () => {
  await fc.assert(
    fc.asyncProperty(
      fc.string().filter((word) => !['-v', '-h', '--version', '--help', 'check', 'render'].includes(word)),
      async (word) => {
        expect(await run([word], { out: () => {}, err: () => {} })).toBe(2);
      },
    ),
  );
});
