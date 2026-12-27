import * as fc from 'fast-check';
import { expect, test } from 'vitest';
import { evaluate } from '../../src/check/evaluate.ts';
import { preview } from '../../src/index.ts';
import { match } from './match.ts';

test('the checker finds no error in what the library writes', () => {
  fc.assert(
    fc.property(match, (input) => {
      const { html } = preview({ ...input, image: { url: 'https://a.example/a.png', alt: 'A' } });
      if (!html) return;
      const { findings } = evaluate(
        { requestedUrl: input.url, finalUrl: input.url, html: `<head>${html}</head>`, pageBytes: 1 },
        new Date(0),
      );
      expect(findings.filter(({ level }) => level === 'error')).toEqual([]);
    }),
    { numRuns: 2_000 },
  );
});
