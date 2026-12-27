import * as fc from 'fast-check';
import type { MatchInput } from '../../src/index.ts';

export const RUNS = { numRuns: 10_000 };

const nasty = fc.constantFrom(
  '</script><script>alert(1)</script>',
  '"><img src=x onerror=alert(1)>',
  '<!--',
  '\u2028',
  '`*_~|[x](https://a.example)',
  '👨‍👩‍👧‍👦',
  '\\',
);
const words = fc.oneof(
  fc.string({ unit: 'grapheme', maxLength: 40 }),
  fc.string({ unit: 'binary', maxLength: 40 }),
  fc.array(fc.oneof(nasty, fc.string({ maxLength: 10 })), { maxLength: 6 }).map((parts) => parts.join('')),
  fc.string({ minLength: 200, maxLength: 1_500 }),
);
const address = fc.webUrl({ withQueryParameters: true, withFragments: true });
const media = fc.record(
  {
    url: address.map((url) => url.replace(/[?#].*/, '') + (url.endsWith('/') ? 'a.png' : '/a.png')),
    alt: words,
    width: fc.integer({ min: 1, max: 4_000 }),
    height: fc.integer({ min: 1, max: 4_000 }),
  },
  { requiredKeys: ['url'] },
);
export const match = fc.record(
  {
    kind: fc.constant('match' as const),
    url: address,
    title: words,
    description: words,
    status: words,
    competition: words,
    siteName: words,
    playedAt: fc.date({ noInvalidDate: true }).map((date) => date.toISOString()),
    participants: fc.array(
      fc.record({ name: words, score: words, avatar: media }, { requiredKeys: ['name'] }),
      { maxLength: 12 },
    ),
    stats: fc.array(fc.record({ label: words, value: words }), { maxLength: 14 }),
    author: fc.record({ name: words, handle: words, avatar: media }, { requiredKeys: ['name'] }),
    image: media,
    images: fc.array(media, { maxLength: 11 }),
  },
  { requiredKeys: ['kind', 'url', 'participants'] },
) as fc.Arbitrary<MatchInput>;
