import { describe, expect, test } from 'vitest';
import { createLinky, type MatchInput, type PreviewOutput, preview, toHtml } from '../../src/index.ts';
import { FULL, SITE, SOLO } from '../samples.ts';

const value = (output: PreviewOutput, name: string): string | undefined =>
  output.tags.find(({ attributes }) => (attributes.property ?? attributes.name) === name)?.attributes.content;
const codes = (output: PreviewOutput) => output.issues.map(({ code, subject }) => `${code} ${subject}`);
const texts = (output: PreviewOutput) => JSON.stringify(output.card);

describe('golden files', () => {
  test('one player', async () => {
    const output = preview(SOLO, SITE);
    expect(output.issues).toEqual([]);
    await expect(`${output.html}\n`).toMatchFileSnapshot('../golden/match-solo.html');
  });

  test('two teams with every field', async () => {
    const output = preview(FULL);
    expect(output.issues).toEqual([]);
    await expect(`${output.html}\n`).toMatchFileSnapshot('../golden/match-full.html');
  });
});

describe('preview (FR-001 to FR-005)', () => {
  test('the same input gives the same output, and tags equal html', () => {
    expect(preview(FULL, SITE)).toEqual(preview(FULL, SITE));
    const { tags, html } = preview(FULL, SITE);
    expect(toHtml(tags)).toBe(html);
  });

  test('defaults fill gaps and the page wins', () => {
    const linky = createLinky({ ...SITE, image: { url: 'https://dimes.example/d.png', alt: 'Logo' } });
    const { image: _, ...bare } = SOLO;
    expect(value(linky.preview(bare), 'og:site_name')).toBe('Sunday Dimes');
    expect(value(linky.preview(bare), 'og:image')).toBe('https://dimes.example/d.png');
    expect(value(linky.preview({ ...SOLO, accentColor: '#000000' }), 'theme-color')).toBe('#000000');
    expect(linky.preview({ ...SOLO, accentColor: '#000000' }).card?.component.accent_color).toBe(0);
  });

  test('a missing picture is a warning', () => {
    const { image: _, ...bare } = SOLO;
    const output = preview(bare);
    expect(output.html).toContain('og:title');
    expect(output.issues).toMatchObject([{ code: 'image.missing', level: 'warning', subject: 'image' }]);
    expect(value(output, 'twitter:card')).toBe('summary');
  });

  test.each(['/r/1', 'javascript:alert(1)', '', `https://a.example/${'x'.repeat(2_100)}`])(
    'address %.30s gives no HTML and one error',
    (url) => {
      const output = preview({ ...SOLO, url });
      expect(output.html).toBe('');
      expect(output.tags).toEqual([]);
      expect(output.issues.filter(({ level }) => level === 'error')).toMatchObject([
        { code: 'url.invalid', subject: 'url' },
      ]);
    },
  );

  test('nonsense never throws', () => {
    for (const input of [null, undefined, 1, 'x', [], {}, { kind: 'match', url: 'https://a.example' }]) {
      expect(preview(input as unknown as MatchInput).html).toBe('');
    }
  });

  test('an unknown kind keeps the standard preview without a card', () => {
    const output = preview({ ...SOLO, kind: 'recipe', title: 'Soup' } as unknown as MatchInput);
    expect(value(output, 'og:title')).toBe('Soup');
    expect(output.card).toBeUndefined();
    expect(codes(output)).toContain('kind.unknown kind');
  });

  test('the description is built when missing', () => {
    expect(value(preview(SOLO), 'og:description')).toBe('Final · Completions 18/24 · Yards 263');
    const plain: MatchInput = { kind: 'match', url: SOLO.url, participants: [{ name: 'Maya' }] };
    expect(value(preview(plain, SITE), 'og:description')).toBe('Sunday Dimes');
    expect(value(preview(plain), 'og:description')).toBe('dimes.example');
  });

  test('unusable settings and fields are reported and skipped', () => {
    const output = preview({
      ...SOLO,
      accentColor: 'red',
      locale: 'not a locale!',
      playedAt: 'yesterday',
      images: [{ url: '/x.png' }],
      extra: 1,
    } as unknown as MatchInput);
    expect(codes(output)).toEqual([
      'value.dropped locale',
      'value.dropped playedAt',
      'value.dropped accentColor',
      'value.dropped images[0]',
      'field.unknown extra',
    ]);
    expect(value(output, 'theme-color')).toBeUndefined();
  });
});

describe('match preset (FR-006)', () => {
  const title = (participants: MatchInput['participants']) =>
    value(preview({ kind: 'match', url: SOLO.url, participants }), 'og:title');

  test('titles', () => {
    expect(
      title([
        { name: 'A', score: '24' },
        { name: 'B', score: '17' },
      ]),
    ).toBe('A 24–17 B');
    expect(title([{ name: 'A', score: '9' }])).toBe('A: 9');
    expect(title([{ name: 'A' }])).toBe('A');
    expect(title([{ name: 'A' }, { name: 'B' }])).toBe('A – B');
    expect(title([{ name: 'A', score: '24' }, { name: 'B' }])).toBe('A – B');
    expect(title([{ name: 'A', score: '3' }, { name: 'B' }, { name: 'C' }])).toBe('A 3 · 3 players');
  });

  test('stats are rows in input order', () => {
    expect(texts(preview(SOLO))).toContain('**Completions** 18/24\\n**Yards** 263');
  });

  test('three or more players are listed', () => {
    const output = preview({
      kind: 'match',
      url: SOLO.url,
      participants: [{ name: 'A', score: '3', result: 'win' }, { name: 'B', score: '2' }, { name: 'C' }],
    });
    expect(texts(output)).toContain('**A** 3 · Win\\n**B** 2\\n**C**');
  });

  test('the result stands in for a missing status', () => {
    const output = preview({ kind: 'match', url: SOLO.url, participants: [{ name: 'A', result: 'draw' }] });
    expect(value(output, 'og:description')).toBe('Draw');
  });

  test('the day is the one written in the timestamp', () => {
    expect(texts(preview({ ...SOLO, playedAt: '2026-12-20T23:30:00-05:00' }))).toContain('Dec 20, 2026');
    for (const playedAt of ['2026-02-30T10:00:00Z', '2026-12-20', '2026-13-01T10:00:00Z']) {
      expect(codes(preview({ ...SOLO, playedAt }))).toContain('value.dropped playedAt');
    }
  });

  test('too many participants or stats are cut with a warning', () => {
    const many = Array.from({ length: 13 }, (_, index) => ({
      label: `L${index}`,
      value: 'v',
      name: `N${index}`,
    }));
    expect(codes(preview({ ...SOLO, participants: many, stats: many }))).toEqual([
      'value.dropped participants',
      'value.dropped stats',
    ]);
    expect(codes(preview({ ...SOLO, participants: many.slice(0, 10), stats: many.slice(0, 12) }))).toEqual(
      [],
    );
    expect(codes(preview({ ...SOLO, participants: many.slice(0, 11), stats: many.slice(0, 12) }))).toEqual([
      'value.dropped participants',
    ]);
  });
});

describe('Discord card (FR-012 to FR-015)', () => {
  test('parts are in the fixed order', () => {
    expect(preview(FULL).card?.component.components).toMatchObject(
      [9, 10, 10, 12, 10].map((type) => ({ type })),
    );
  });

  test('empty parts add nothing', () => {
    const output = preview({ kind: 'match', url: SOLO.url, participants: [{ name: 'A' }] });
    expect(output.card?.component.components).toHaveLength(2);
  });

  test('a square picture sits beside the title', () => {
    const output = preview({
      ...SOLO,
      image: { url: 'https://a.example/a.png', width: 400, height: 400, alt: 'A' },
    });
    expect(output.card?.component.components).toMatchObject([{ type: 9, accessory: { type: 11 } }, {}, {}]);
    expect(value(output, 'twitter:card')).toBe('summary');
  });

  test('a long description is shortened to fit', () => {
    const output = preview({ ...SOLO, description: 'word '.repeat(1_000) });
    expect(output.cardBytes).toBeLessThanOrEqual(3_000);
    expect(texts(output)).toContain('### Maya Chen: 112.4');
    expect(texts(output)).toContain('(https://dimes.example/r/8412)');
    expect(codes(output)).toContain('card.shortened text');
  });

  test('parts are cut in the documented order', () => {
    const long = 'ä'.repeat(120);
    const output = preview({
      ...SOLO,
      description: long,
      stats: Array.from({ length: 12 }, (_, index) => ({ label: `S${index}`, value: long })),
      images: Array.from({ length: 5 }, (_, index) => ({ url: `https://a.example/${index}.png`, alt: long })),
    });
    expect(codes(output)).toEqual(['card.shortened media', 'card.shortened details']);
    expect(texts(output)).toContain('-# Final');
  });

  test('a title that cannot fit leaves only the standard preview', () => {
    const output = preview({ ...SOLO, title: 'x'.repeat(3_100) });
    expect(output.card).toBeUndefined();
    expect(output.html).toContain('og:title');
    expect(output.html).not.toContain('discord:component-embed');
    expect(output.issues[0]).toMatchObject({ code: 'card.omitted', level: 'error' });
  });

  test('text shows as written, unless Markdown is asked for', () => {
    expect(texts(preview({ ...SOLO, title: '**x** <@1> [a](b)' }))).toContain(
      '### \\\\*\\\\*x\\\\*\\\\* \\\\<@1\\\\> \\\\[a\\\\](b)',
    );
    const marked = preview({ ...SOLO, description: '**Big** win', descriptionFormat: 'markdown' });
    expect(texts(marked)).toContain('"**Big** win"');
    expect(value(marked, 'og:description')).toBe('Big win');
  });

  test('round brackets in the address do not end the link', () => {
    expect(texts(preview({ ...SOLO, url: 'https://a.example/x_(y)' }))).toContain(
      '](https://a.example/x_%28y%29)',
    );
  });

  test('the card can be switched off', () => {
    expect(preview({ ...SOLO, card: false }).card).toBeUndefined();
    expect(preview(SOLO, { card: false }).card).toBeUndefined();
    expect(preview({ ...SOLO, card: true }, { card: false }).card).toBeDefined();
  });
});

describe('standard tags (FR-017 to FR-020)', () => {
  test('each tag appears once', () => {
    const names = preview(FULL).tags.map(({ attributes }) => Object.values(attributes)[0]);
    expect(new Set(names).size).toBe(names.length);
    expect(names).toEqual(
      expect.arrayContaining([
        'og:title',
        'og:description',
        'og:url',
        'og:type',
        'og:site_name',
        'og:image',
        'twitter:card',
      ]),
    );
  });

  test('hard limits', () => {
    const output = preview({
      ...SOLO,
      siteName: 's'.repeat(300),
      image: { url: 'https://a.example/a.png', alt: 'a'.repeat(5_000) },
    });
    expect(value(output, 'og:site_name')).toHaveLength(256);
    expect(value(output, 'og:image:alt')).toHaveLength(4_096);
    const long = preview({ ...SOLO, image: { url: `https://a.example/${'x'.repeat(2_100)}.png`, alt: 'A' } });
    expect(value(long, 'og:image')).toBeUndefined();
    expect(codes(long)).toContain('value.dropped image');
  });

  test('large or small picture', () => {
    const shape = (width?: number, height?: number) =>
      value(
        preview({
          ...SOLO,
          image: { url: 'https://a.example/a.png', alt: 'A', ...(width && height ? { width, height } : {}) },
        }),
        'twitter:card',
      );
    expect(shape(1500, 1000)).toBe('summary_large_image');
    expect(shape(1499, 1000)).toBe('summary');
    expect(shape()).toBe('summary_large_image');
  });

  test('the canonical link can be left to the site', () => {
    expect(preview(SOLO).html).toContain('rel="canonical"');
    expect(preview(SOLO, { canonical: false }).html).not.toContain('canonical');
  });

  test('file types that apps cannot show are left out', () => {
    expect(codes(preview({ ...SOLO, image: { url: 'https://a.example/a.svg', alt: 'A' } }))).toContain(
      'value.dropped image',
    );
  });
});
