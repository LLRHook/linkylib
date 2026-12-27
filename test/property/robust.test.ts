import * as fc from 'fast-check';
import { test } from 'vitest';
import { type MatchInput, preview } from '../../src/index.ts';
import { RUNS } from './match.ts';

test('anything at all never throws', () => {
  const field = fc.constantFrom(
    'url',
    'title',
    'participants',
    'stats',
    'image',
    'images',
    'author',
    'locale',
    'playedAt',
  );
  fc.assert(
    fc.property(
      fc.anything(),
      fc.dictionary(field, fc.anything()),
      fc.anything(),
      (input, fields, defaults) => {
        preview(input as MatchInput, defaults as object);
        preview(
          Object.assign(
            { kind: 'match', url: 'https://a.example', title: 'x' },
            fields,
          ) as unknown as MatchInput,
          fields as object,
        );
      },
    ),
    RUNS,
  );
});
