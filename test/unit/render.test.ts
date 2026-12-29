import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, test } from 'vitest';
import schema from '../../preview.schema.json' with { type: 'json' };
import { render } from '../../src/cli/render.ts';
import { type PreviewInput, preview } from '../../src/index.ts';
import { FULL, GENERIC, SITE, SOLO } from '../samples.ts';

const folder = mkdtempSync(join(tmpdir(), 'linkylib-render-'));
afterAll(() => rmSync(folder, { recursive: true, force: true }));

function defaultsFile(content: unknown): string {
  const file = join(folder, 'defaults.json');
  writeFileSync(file, typeof content === 'string' ? content : JSON.stringify(content));
  return file;
}

async function* chunks(bytes: Uint8Array): AsyncGenerator<Uint8Array> {
  // One byte at a time, so that characters are split between chunks.
  for (const byte of bytes) yield Uint8Array.of(byte);
}

async function run(input: unknown, ...args: string[]) {
  let out = '';
  let err = '';
  const text = typeof input === 'string' ? input : JSON.stringify(input);
  const code = await render(args, {
    out: (part) => {
      out += part;
    },
    err: (part) => {
      err += part;
    },
    stdin: chunks(input instanceof Uint8Array ? input : new TextEncoder().encode(text)),
  });
  return { code, out, err };
}

const url = 'https://site.example/page';
const media = { url: 'https://site.example/a.png', width: 600, height: 600, alt: 'A' };
const at = '2026-12-20T18:00:00-05:00';
const price = { amount: '49.90', currency: 'EUR' };

/** Every field of every kind. The compiler holds these against the TypeScript type. */
const INPUTS: PreviewInput[] = [
  {
    ...GENERIC,
    descriptionFormat: 'markdown',
    images: [media],
    author: { name: 'Ann', handle: 'ann', url, avatar: media },
    publishedAt: at,
    actions: [{ label: 'Open', url }],
    siteName: 'Site',
    accentColor: '#112233',
    locale: 'en-IE',
    labels: { soldOut: 'Gone' },
    card: { parts: ['header', 'title', 'text', 'details', 'media', 'actions', 'footer'] },
  },
  { ...FULL, title: 'Final', card: false },
  { kind: 'article', url, title: 'A', section: 'News', readingMinutes: 4, updatedAt: at, card: true },
  {
    kind: 'product',
    url,
    title: 'P',
    price,
    previousPrice: price,
    availability: 'soldOut',
    rating: { value: 4.6, max: 5, count: 212 },
    brand: 'B',
  },
  {
    kind: 'event',
    url,
    title: 'E',
    startsAt: at,
    endsAt: at,
    timeZone: 'America/New_York',
    venue: 'Hall',
    online: true,
    status: 'cancelled',
    price,
  },
  {
    kind: 'video',
    url,
    title: 'V',
    file: { url: 'https://site.example/v.mp4' },
    durationSeconds: 62,
    views: 1200,
  },
  {
    kind: 'profile',
    url,
    title: 'Ann',
    handle: 'ann',
    avatar: media,
    counts: [{ label: 'Posts', value: '9' }],
  },
];

describe('render (FR-029, API-006)', () => {
  test('prints the HTML of preview()', async () => {
    const { code, out, err } = await run(FULL);
    expect(code).toBe(0);
    expect(out).toBe(`${preview(FULL).html}\n`);
    expect(err).toBe('');
  });

  test('--tags prints the tag list and --defaults applies the site values', async () => {
    const { code, out } = await run(SOLO, '--tags', '--defaults', defaultsFile(SITE));
    expect(code).toBe(0);
    expect(JSON.parse(out)).toEqual(preview(SOLO, SITE).tags);
  });

  test('issues go to standard error and leave the HTML clean', async () => {
    const { image: _, ...page } = SOLO;
    const { code, out, err } = await run(page);
    expect(code).toBe(0);
    expect(out).toBe(`${preview(page).html}\n`);
    expect(err).toMatch(/^warning: image\.missing \(image\): .+\n$/);
  });

  test('a field name from the input cannot control the terminal', async () => {
    const { code, err } = await run({ ...SOLO, 'x\u001b[2Jy': 1 });
    expect(code).toBe(0);
    expect(err).toContain('field.unknown');
    expect(err).not.toContain('\u001b');
  });

  test.each([
    ['url', { ...SOLO, url: '/relative' }, 'url.invalid'],
    ['title', { ...GENERIC, title: ' ' }, 'title.missing'],
  ])('an unusable %s exits 1 without output', async (_, input, issue) => {
    for (const args of [[], ['--tags']]) {
      const { code, out, err } = await run(input, ...args);
      expect({ code, out }).toEqual({ code: 1, out: '' });
      expect(err).toContain(issue);
    }
  });

  test('strict defaults end with 1 on an error and allow warnings', async () => {
    const file = defaultsFile({ strict: true });
    const { image: _, ...page } = SOLO;
    expect((await run(page, '--defaults', file)).code).toBe(0);
    const failed = await run({ ...page, url: 'nope' }, '--defaults', file);
    expect(failed).toMatchObject({ code: 1, out: '' });
    expect(failed.err).toContain('url.invalid');
  });

  test('a byte order mark is accepted', async () => {
    const bytes = new TextEncoder().encode(`\uFEFF${JSON.stringify(FULL)}`);
    expect((await run(bytes)).out).toBe(`${preview(FULL).html}\n`);
  });
});

describe('input that is not valid exits 2 (FR-029)', () => {
  const SECRET = 'hunter2';

  test.each<[string, unknown, string]>([
    ['empty input', '', 'input is not valid JSON in UTF-8.'],
    ['bad syntax', SECRET, 'input is not valid JSON in UTF-8.'],
    ['bad UTF-8', Uint8Array.of(0x22, 0xff, 0x22), 'input is not valid JSON in UTF-8.'],
    ['a list', [SECRET], 'input must be of type object.'],
    ['null', null, 'input must be of type object.'],
    ['no kind', { url }, 'input.kind is missing.'],
    ['an inherited name', { kind: 'toString', url }, 'input.kind must be one of: generic, match, '],
    ['no title', { kind: 'article', url }, 'input.title is missing.'],
    ['no participants', { kind: 'match', url }, 'input.participants is missing.'],
    ['no time zone', { kind: 'event', url, title: 'E', startsAt: at }, 'input.timeZone is missing.'],
    ['a null field', { ...GENERIC, siteName: null }, 'input.siteName must be of type string.'],
    [
      'a numeric score',
      { ...SOLO, participants: [{ name: SECRET, score: 1 }] },
      'participants[0].score must',
    ],
    ['a numeric price', { ...INPUTS[3], price: { ...price, amount: 49.9 } }, 'input.price.amount must be of'],
    ['a wrong label', { ...GENERIC, labels: { [SECRET]: 1 } }, 'input.labels.* must be of type string.'],
    [
      'a wrong part',
      { ...GENERIC, card: { parts: [SECRET] } },
      'input.card.parts[0] must be one of: header,',
    ],
    ['a card payload', { ...GENERIC, card: { payload: {} } }, 'input.card.parts is missing.'],
    ['a wrong link', { ...GENERIC, link: SECRET }, 'input.link must be of type boolean.'],
  ])('%s', async (_, input, message) => {
    const { code, out, err } = await run(input);
    expect({ code, out }).toEqual({ code: 2, out: '' });
    expect(err).toContain(message);
    expect(err.trim().split('\n')).toHaveLength(1);
    expect(err).not.toContain(SECRET);
  });

  test.each<[string, unknown, string]>([
    ['bad syntax', SECRET, 'defaults is not valid JSON in UTF-8.'],
    ['a wrong value', { siteName: 5 }, 'defaults.siteName must be of type string.'],
    ['a wrong list', { trackingParams: [1] }, 'defaults.trackingParams[0] must be of type string.'],
  ])('defaults with %s', async (_, content, message) => {
    const result = await run(SOLO, '--defaults', defaultsFile(content));
    expect(result).toEqual({ code: 2, out: '', err: `${message}\n` });
  });

  test('a defaults file that cannot be read', async () => {
    const result = await run(SOLO, '--defaults', join(folder, SECRET));
    expect(result).toEqual({ code: 2, out: '', err: 'defaults could not be read.\n' });
  });

  test.each([[['--defaults']], [[`--${SECRET}`]], [[SECRET]], [['--tags=yes']]])(
    'arguments %j',
    async (args) => {
      const { code, out, err } = await run(SOLO, ...args);
      expect({ code, out }).toEqual({ code: 2, out: '' });
      expect(err).toContain('Usage: linkylib render');
      expect(err).not.toContain(SECRET);
    },
  );
});

describe('preview.schema.json (IR-004, API-010)', () => {
  test.each(INPUTS.map((input) => [input.kind, input] as const))('accepts a full %s', async (_, input) => {
    expect((await run(input)).code).toBe(0);
  });

  test('covers every kind', () => {
    expect(INPUTS.map((input) => input.kind)).toEqual(schema.properties.kind.enum);
  });

  test('fields of another kind are left to preview()', async () => {
    const { code, err } = await run({ ...GENERIC, participants: 5 });
    expect(code).toBe(0);
    expect(err).toContain('field.unknown (participants)');
  });

  test('uses only the keywords that render checks', () => {
    const used = new Set<string>();
    const visit = (rule: object): void => {
      for (const [keyword, value] of Object.entries(rule)) {
        used.add(keyword);
        if (keyword === 'properties' || keyword === '$defs')
          for (const next of Object.values(value)) visit(next as object);
        else if (keyword === 'allOf') value.forEach(visit);
        else if (['items', 'additionalProperties', 'if', 'then'].includes(keyword)) visit(value);
      }
    };
    visit(schema);
    const checked = ['$ref', 'type', 'const', 'enum', 'required', 'properties', 'additionalProperties'];
    const notes = ['$schema', '$defs', 'title', 'description'];
    expect([...used].sort()).toEqual([...checked, 'items', 'allOf', 'if', 'then', ...notes].sort());
  });
});
