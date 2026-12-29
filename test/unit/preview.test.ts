import { describe, expect, test } from 'vitest';
import {
  createLinky,
  type MatchInput,
  PreviewError,
  type PreviewOutput,
  preview,
  toHtml,
} from '../../src/index.ts';
import { FULL, GENERIC, SITE, SOLO, VIEWER } from '../samples.ts';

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
  test('strict mode throws the first error, never a warning', () => {
    const site = createLinky({ strict: true });
    const broken = () => site.preview({ ...SOLO, url: '/relative' });
    expect(broken).toThrow(PreviewError);
    expect(broken).toThrow(
      expect.objectContaining({ code: 'url.invalid', issue: expect.objectContaining({ subject: 'url' }) }),
    );
    expect(() => site.preview({ ...SOLO, title: 'a'.repeat(4000) })).toThrow(PreviewError);
    const { image: _, ...without } = SOLO;
    expect(codes(site.preview(without))).toEqual(['image.missing image']);
  });

  test('defaults are validated even on pages with overrides, strict configuration fails at setup', () => {
    const wrong = { accentColor: 'red', canonical: 'no', sitename: 'Example' } as unknown as Parameters<
      typeof createLinky
    >[0];
    const site = createLinky(wrong);
    expect(codes(site.preview(FULL))).toEqual([
      'defaults.invalid defaults.accentColor',
      'defaults.invalid defaults.canonical',
      'field.unknown defaults.sitename',
    ]);
    expect(() => createLinky({ ...wrong, strict: true })).toThrow(PreviewError);
    expect(() => createLinky({ strict: true, image: { url: SOLO.url } })).not.toThrow();
  });

  test('malformed untyped defaults report errors on every page, strict setup rejects them', () => {
    const wrong = {
      strict: 'true',
      canonical: 'false',
      card: 'false',
      trackingParams: 'ref',
      labels: ['x'],
      siteName: {},
      locale: 'en_US',
      image: { url: 'invalid' },
    };
    const site = createLinky(wrong as unknown as Parameters<typeof createLinky>[0]);
    for (const input of [FULL, SOLO]) {
      expect(codes(site.preview(input))).toEqual(
        Object.keys(wrong).map((field) => `defaults.invalid defaults.${field}`),
      );
    }
    expect(() => createLinky({ strict: true, card: { parts: ['unknown' as 'title'] } })).toThrow(
      PreviewError,
    );
  });

  test('a custom title or one missing score does not erase the result', () => {
    expect(texts(preview({ ...FULL, title: 'Championship' }))).toContain('**Harbor Lions** 24 · Win');
    const mixed = preview({ ...FULL, participants: [{ name: 'A', score: '1' }, { name: 'B' }] });
    expect(value(mixed, 'og:title')).toBe('A – B');
    expect(texts(mixed)).toContain('**A** 1');
  });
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

describe('generic pages', () => {
  test('a public page needs no match data and uses a neutral link', () => {
    const output = preview({ kind: 'generic', url: FULL.url, title: 'Studio hours' }, SITE);
    const clean = 'https://league.example/games/77?tab=box';
    expect(value(output, 'og:type')).toBe('website');
    expect(value(output, 'og:description')).toBe(SITE.siteName);
    expect(value(output, 'og:url')).toBe(clean);
    expect(output.html).toContain(`rel="canonical" href="${clean}"`);
    expect(texts(output)).toContain(`[Open](${clean})`);
    expect(output.html).not.toContain('Match result');
    expect(codes(output)).toEqual(['image.missing image']);
  });

  test('link:false omits all generated page links but keeps a valid branded card', async () => {
    const output = createLinky(VIEWER).preview(GENERIC);
    expect(output).toEqual(preview(GENERIC, { ...VIEWER, canonical: true }));
    expect(output.issues).toEqual([]);
    expect(output.html).toBe(toHtml(output.tags));
    expect(output.html).not.toMatch(/og:url|canonical|Match result|\]\(/);
    expect(output.card).toBeDefined();
    expect(texts(output)).toContain(GENERIC.image?.url);
    expect(texts(output)).toContain(GENERIC.title);
    expect(value(output, 'og:description')).toBe(GENERIC.description);
    expect(output.cardBytes).toBeLessThanOrEqual(3_000);
    await expect(`${output.html}\n`).toMatchFileSnapshot('../golden/generic.html');
  });

  test('no empty header, no generated page address, and no sports fields', () => {
    const page = { ...GENERIC, url: 'https://public.example/invite', participants: [{ name: 'Ignored' }] };
    const output = preview(page);
    expect(output.card?.component.components).toMatchObject([{ content: '### A bill to split' }, {}, {}]);
    expect(output.html).not.toMatch(/public\.example|Ignored/);
    expect(codes(output)).toEqual(['field.unknown participants']);
    const linked = preview({ ...GENERIC, link: true, card: false }, VIEWER);
    expect(linked.card).toBeUndefined();
    expect(linked.html).not.toContain('canonical');
    expect(value(linked, 'og:url')).toBe(GENERIC.url);
  });

  test('a generic page requires a title and a public address even with links disabled', () => {
    expect(codes(preview({ ...GENERIC, title: ' ' }))).toEqual(['title.missing title']);
    expect(preview({ ...GENERIC, url: '/local' }).html).toBe('');
    expect(preview({ ...GENERIC, url: `\t${GENERIC.url}` }).html).toBe('');
    expect(preview({ ...SOLO, actions: [{ label: 'Open', url: `${SOLO.url}\n` }] }).issues).toMatchObject([
      { code: 'value.dropped', subject: 'actions[0]' },
    ]);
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

  test('untrusted JSON cannot select a preset or a result through string coercion', () => {
    for (const bad of [{ toString: 1 }, ['match'], 'constructor', '__proto__']) {
      const wrongKind = preview({ ...SOLO, kind: bad, title: 'A' } as unknown as MatchInput);
      expect(codes(wrongKind)).toContain('kind.unknown kind');
      expect(wrongKind.card).toBeUndefined();
      const participant = { name: 'A', result: bad };
      const output = preview({ kind: 'match', url: SOLO.url, participants: [participant] } as MatchInput);
      expect(codes(output)).toContain('value.dropped participants[0].result');
      expect(value(output, 'og:description')).toBe('dimes.example');
    }
  });

  test('the author keeps their own thumbnail on a solo match, as in 0.1', () => {
    const player = { url: 'https://a.example/player.png', alt: 'Player' };
    const author = { url: 'https://a.example/author.png', alt: 'Author' };
    const output = preview({
      ...SOLO,
      participants: [{ name: 'Player', avatar: player }],
      author: { name: 'Author', avatar: author },
    });
    expect(texts(output)).toContain('**Author**');
    expect(texts(output)).toContain(author.url);
    expect(texts(output)).not.toContain(player.url);
    const profile = preview({
      kind: 'profile',
      url: SOLO.url,
      title: 'Player',
      avatar: player,
      author: { name: 'Author', avatar: author },
    });
    expect(texts(profile)).toContain(player.url);
    expect(texts(profile)).not.toContain(author.url);
  });

  test('missing opponent names cannot silently turn a match into a solo win', () => {
    for (const opponent of [null, { name: ' ' }]) {
      const participants = [{ name: 'A', score: '3', result: 'win' }, opponent];
      const output = preview({ ...SOLO, participants } as MatchInput);
      expect(codes(output)).toContain('value.dropped participants[1].name');
      expect(output.html).toBe('');
    }
  });

  test('the day is the one written in the timestamp', () => {
    expect(texts(preview({ ...SOLO, playedAt: '2026-12-20T23:30:00-05:00' }))).toContain('Dec 20, 2026');
    for (const playedAt of [
      '2026-02-30T10:00:00Z',
      '2026-12-20',
      '2026-13-01T10:00:00Z',
      '2026-12-20T55:88:00Z',
      '2026-12-20T12:15:00+05:90',
    ]) {
      expect(codes(preview({ ...SOLO, playedAt }))).toContain('value.dropped playedAt');
    }
  });

  test('too many participants or stats are cut with a warning', () => {
    const many = Array.from({ length: 13 }, (_, index) => ({
      label: `L${index}`,
      value: 'v',
      name: `N${index}`,
    }));
    const output = preview({ ...SOLO, participants: many, stats: many });
    expect(value(output, 'og:title')).toBe('N0 · 13 players');
    expect(codes(output)).toEqual(['value.dropped participants', 'value.dropped stats']);
    expect(codes(preview({ ...SOLO, participants: many.slice(0, 10), stats: many.slice(0, 12) }))).toEqual(
      [],
    );
    expect(codes(preview({ ...SOLO, participants: many.slice(0, 11), stats: many.slice(0, 12) }))).toEqual([
      'value.dropped participants',
    ]);
  });
});

describe('Discord card (FR-012 to FR-015)', () => {
  test('safe link buttons use at most five slots and report long values', () => {
    const button = { label: 'Scores', url: 'https://public.example/scores' };
    const items = [
      { ...button, label: 'a'.repeat(81) },
      button,
      { ...button, url: 'javascript:bad' },
      { ...button, url: button.url + 'x'.repeat(512) },
      button,
      button,
    ];
    const output = preview({ ...SOLO, actions: items });
    expect(output.card?.component.components).toContainEqual({
      type: 1,
      components: [`${'a'.repeat(79)}…`, 'Scores', 'Scores'].map((label) => ({
        type: 2,
        style: 5,
        url: button.url,
        label,
      })),
    });
    expect(codes(output)).toEqual([
      'value.dropped actions',
      'value.shortened actions[0].label',
      'value.dropped actions[2]',
      'value.dropped actions[3]',
    ]);
    const unlinked = preview({ ...GENERIC, actions: [button] });
    expect(unlinked.html).not.toContain(button.url);
    expect(codes(unlinked)).toContain('value.dropped actions');
  });

  test('part order, unknown parts and label overrides', () => {
    const output = preview({ ...SOLO, card: { parts: ['media', 'title', 'other' as 'text'] } });
    expect(output.card?.component.components).toMatchObject([
      { type: 12 },
      { type: 10, content: '### Maya Chen: 112.4' },
    ]);
    expect(codes(output)).toEqual(['card.part.unknown card.parts[2]']);
    const site = createLinky({ labels: { match: 'Game', soldOut: 'Ausverkauft' } });
    expect(texts(site.preview(SOLO))).toContain('[Game]');
    expect(texts(site.preview({ ...SOLO, labels: { match: 'Result' } }))).toContain('[Result]');
    const product = site.preview({ kind: 'product', url: SOLO.url, title: 'Shirt', availability: 'soldOut' });
    expect(value(product, 'og:description')).toBe('Ausverkauft');
    expect(texts(product)).toContain('Ausverkauft');
    const win = preview({
      ...SOLO,
      status: '',
      participants: [{ name: 'A', result: 'win' }],
      labels: { win: 'Sieg' },
    });
    expect(value(win, 'og:description')).toBe('Sieg · Completions 18/24 · Yards 263');
    expect(texts(win)).toContain('Sieg');
  });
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

  test('videos belong in the Discord gallery, never the primary picture or avatar', () => {
    const clip = { url: 'https://a.example/clip.mp4', alt: 'A clip' };
    const output = preview({
      ...SOLO,
      image: clip,
      author: { name: 'Editor', avatar: clip },
      images: [clip],
    });
    expect(value(output, 'og:image')).toBeUndefined();
    expect(codes(output)).toContain('value.dropped image');
    expect(codes(output)).toContain('value.dropped author.avatar');
    expect(texts(output)).toContain(clip.url);
  });
});
