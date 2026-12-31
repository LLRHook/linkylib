import { describe, expect, test } from 'vitest';
import { examples } from '../../demo/pages.ts';
import { type PreviewInput, type PreviewOutput, preview } from '../../src/index.ts';
import { Issues } from '../../src/issues.ts';
import { PAGE_PRESETS } from '../../src/presets/pages.ts';

type Kind = keyof typeof PAGE_PRESETS;

test.each(examples('https://park.example/'))('$kind golden page', async (input) => {
  const output = preview(input);
  expect(output.issues).toEqual([]);
  await expect(`${output.html}\n`).toMatchFileSnapshot(`../golden/page-${input.kind}.html`);
});

const url = 'https://site.example/page';
const image = { url: 'https://site.example/p.png', width: 1200, height: 630, alt: 'Picture' };
const avatar = { url: 'https://site.example/a.png', width: 200, height: 200, alt: 'Portrait' };
const mp4 = { url: 'https://site.example/v.mp4', width: 1280, height: 720, alt: 'Clip' };

const run = (input: object): PreviewOutput =>
  preview({ url, title: 'Title', image, ...input } as PreviewInput);
const tag = (output: PreviewOutput, name: string): string | undefined =>
  output.tags.find(({ attributes }) => (attributes.property ?? attributes.name) === name)?.attributes.content;
const parts = (output: PreviewOutput) => output.card?.component.components as Record<string, unknown>[];
const card = (output: PreviewOutput) => JSON.stringify(output.card);

function build(kind: Kind, input: Record<string, unknown>, locale = 'en-US') {
  const issues = new Issues();
  const preset = PAGE_PRESETS[kind].build(input, locale, issues, {});
  return { ...preset, issues: issues.list.map(({ code, subject }) => `${code} ${subject}`) };
}

describe('article (FR-007)', () => {
  const input = {
    kind: 'article',
    author: { name: 'Ada Park' },
    publishedAt: '2026-12-20T23:30:00-05:00',
    updatedAt: '2026-12-21T08:00:00Z',
    section: 'Science',
    readingMinutes: 5,
  };

  test('header names the author, last line shows the date', () => {
    const output = run(input);
    expect(output.issues).toEqual([]);
    expect(card(output)).toContain('**Ada Park**');
    expect(parts(output).at(-1)?.content).toMatch(/^-# Science · 5 .+ · Dec 20, 2026$/);
    expect(tag(output, 'og:type')).toBe('article');
    expect(tag(output, 'og:description')).toBe('Ada Park · Dec 20, 2026');
    expect(tag(output, 'article:published_time')).toBe(input.publishedAt);
    expect(tag(output, 'article:modified_time')).toBe(input.updatedAt);
    expect(tag(output, 'article:author')).toBe('Ada Park');
    expect(tag(output, 'article:section')).toBe('Science');
  });

  test('without details the description uses the site name or host (FR-005)', () => {
    const named = preview({ kind: 'article', title: 'Title', url }, { siteName: 'Harbor News' });
    expect(tag(named, 'og:description')).toBe('Harbor News');
    expect(tag(run({ kind: 'article' }), 'og:description')).toBe('site.example');
  });
});

describe('product (FR-008)', () => {
  const price = { amount: '49.90', currency: 'EUR' };

  test('price and sold-out label are in the card and the description', () => {
    const labels = { soldOut: 'Gone' };
    const output = run({ kind: 'product', locale: 'en-IE', price, availability: 'soldOut', labels });
    expect(output.issues).toEqual([]);
    expect(tag(output, 'og:description')).toBe('€49.90 · Gone');
    expect(card(output)).toContain('€49.90');
    expect(card(output)).toContain('**Gone**');
  });

  test('no price gives no price row, even with a previous price', () => {
    expect(build('product', { previousPrice: price }).rows).toEqual([]);
    expect(build('product', { price, previousPrice: price }).rows).toHaveLength(2);
  });

  test.each([
    ['12345678901234567890.125', 'USD', '$12,345,678,901,234,567,890.125'],
    ['5', 'USD', '$5.00'],
    ['1200.00', 'JPY', '¥1,200'],
  ])('%s %s keeps every digit', (amount, currency, shown) => {
    expect(build('product', { price: { amount, currency } }).summary).toEqual([shown]);
  });

  test.each([
    { amount: 49.9, currency: 'EUR' },
    { amount: '-1', currency: 'EUR' },
    { amount: '1e3', currency: 'EUR' },
    { amount: '1', currency: 'euro' },
    '49.90 EUR',
  ])('price %j is reported and left out', (bad) => {
    expect(build('product', { price: bad })).toMatchObject({ rows: [], issues: ['value.dropped price'] });
  });

  test('rating shows its max, and its count when known', () => {
    const footer = (rating: unknown) => build('product', { brand: 'Acme', rating }).footer.join(' · ');
    expect(footer({ value: 4.6, max: 5, count: 212 })).toMatch(/^Acme · .*4\.6\/5 \(212\)$/);
    expect(footer({ value: 4.6, max: 5 })).toMatch(/4\.6\/5$/);
    expect(footer({ value: 6, max: 5 })).toBe('Acme');
  });
});

describe('event (FR-009)', () => {
  const input = {
    kind: 'event',
    startsAt: '2026-12-20T23:00:00Z',
    timeZone: 'America/New_York',
    venue: 'Town Hall',
  };

  test('shows the local date and time with the zone name', () => {
    const output = run(input);
    expect(output.issues).toEqual([]);
    expect(tag(output, 'og:description')).toBe('Dec 20, 2026, 6:00 PM EST · Town Hall');
    expect(card(output)).toContain('Dec 20, 2026, 6:00 PM EST');
    expect(tag(output, 'og:title')).toBe('Title');
  });

  test('cancelled comes first in the title', () => {
    const output = run({ ...input, status: 'cancelled', labels: { cancelled: 'Called off' } });
    expect(tag(output, 'og:title')).toBe('Called off: Title');
    expect(card(output)).toContain('### Called off: Title');
  });

  test('a status never stands in for a missing title', () => {
    expect(build('event', { ...input, status: 'cancelled' }).title).toBe('');
    expect(run({ ...input, title: ' ', status: 'cancelled' }).html).toBe('');
  });

  test('end, zone and start are checked', () => {
    expect(build('event', { ...input, endsAt: '2026-12-21T01:00:00Z' }).summary[0]).toBe(
      'Dec 20, 2026, 6:00 – 8:00 PM EST',
    );
    expect(build('event', { ...input, endsAt: '2026-12-20T01:00:00Z' })).toMatchObject({
      summary: ['Dec 20, 2026, 6:00 PM EST', 'Town Hall'],
      issues: ['value.dropped endsAt'],
    });
    for (const timeZone of [undefined, '+05:00', 'Mars/Base', {}]) {
      expect(build('event', { ...input, timeZone })).toMatchObject({
        summary: ['Dec 20, 2026', 'Town Hall'],
        issues: ['value.dropped timeZone'],
      });
    }
    expect(build('event', { timeZone: 'UTC' }).issues).toEqual(['value.dropped startsAt']);
  });
});

describe('video (FR-010)', () => {
  const gallery = (output: PreviewOutput) => {
    const items = parts(output).find(({ type }) => type === 12)?.items ?? [];
    return (items as { media: { url: string } }[]).map(({ media }) => media.url);
  };

  test('a direct file is the gallery item', () => {
    const output = run({
      kind: 'video',
      file: mp4,
      author: { name: 'Ada' },
      durationSeconds: 245,
      views: 1234,
    });
    expect(output.issues).toEqual([]);
    expect(gallery(output)).toEqual([mp4.url]);
    expect(tag(output, 'og:video')).toBe(mp4.url);
    expect(tag(output, 'og:video:type')).toBe('video/mp4');
    expect(tag(output, 'og:type')).toBe('video.other');
    expect(tag(output, 'og:description')).toBe('Ada · 4:05');
    expect(card(output)).toContain('1,234');
  });

  test.each([undefined, image, { url: 'https://site.example/watch', alt: 'Page' }])(
    'file %j leaves the poster and no video tag',
    (file) => {
      const output = run({ kind: 'video', file });
      expect(gallery(output)).toEqual([image.url]);
      expect(output.html).not.toContain('og:video');
    },
  );

  test('long videos show hours', () => {
    expect(build('video', { durationSeconds: 3_725 }).summary).toEqual(['1:02:05']);
  });
});

describe('profile (FR-011)', () => {
  const counts = [
    { label: 'Followers', value: '1,200' },
    { label: 'Posts', value: '34' },
  ];

  test('name and handle stand beside the avatar', () => {
    const output = run({
      kind: 'profile',
      title: 'Ada Park',
      handle: '@ada',
      avatar,
      counts,
      image: undefined,
    });
    expect(output.issues).toEqual([]);
    const section = parts(output)[0] as { components: { content: string }[]; accessory: { media: object } };
    expect(section.components[0]?.content).toMatch(/^\*\*Ada Park\*\* @ada/);
    expect(section.accessory.media).toEqual({ url: avatar.url });
    expect(tag(output, 'og:image')).toBe(avatar.url);
    expect(tag(output, 'og:description')).toBe('@ada · Followers 1,200');
    expect(parts(output).at(-1)?.content).toBe('-# Followers 1,200 · Posts 34');
  });

  test('the small layout is used even with a wide picture', () => {
    const output = run({ kind: 'profile' });
    expect(tag(output, 'twitter:card')).toBe('summary');
    expect(tag(output, 'og:type')).toBe('profile');
  });

  test('only four counts are used', () => {
    const many = Array.from({ length: 6 }, (_, index) => ({ label: `L${index}`, value: '1' }));
    expect(build('profile', { counts: many })).toMatchObject({ issues: ['value.dropped counts'] });
    expect(build('profile', { counts: many }).footer).toHaveLength(4);
  });
});

test('bad values of any type never throw and never reach the output', () => {
  const hostile = {
    toString: () => {
      throw new Error('coerced');
    },
  };
  const junk = [
    null,
    undefined,
    '',
    'x',
    -1,
    1.5,
    Number.NaN,
    true,
    [],
    [null],
    {},
    Symbol('s'),
    1n,
    hostile,
  ];
  for (const [kind, { fields }] of Object.entries(PAGE_PRESETS)) {
    for (const value of junk) {
      const input = Object.fromEntries([...fields, 'author', 'publishedAt'].map((field) => [field, value]));
      const preset = build(kind as Kind, input);
      expect(JSON.stringify(preset)).not.toMatch(/undefined|\[object|coerced/);
    }
  }
});
