import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { cardLinkAllowed, evaluate, readableBytes, resolveAddress } from '../../src/check/evaluate.ts';
import { pictureAddresses, readTags } from '../../src/check/html.ts';
import { measure } from '../../src/check/picture.ts';
import type { PageFacts, PictureFacts } from '../../src/check/types.ts';
import { printReport } from '../../src/cli/print.ts';
import { preview } from '../../src/index.ts';
import { byteLength } from '../../src/text.ts';
import { SITE, SOLO } from '../samples.ts';

const PAGE = SOLO.url;
const IMAGE = SOLO.image?.url as string;
const GOOD_HTML = `<!doctype html><html><head><title>x</title>\n${preview(SOLO, SITE).html}\n</head><body><p>x</p></body></html>`;
const GOOD_PICTURE: PictureFacts = {
  url: IMAGE,
  status: 200,
  bytes: 90_000,
  type: 'png',
  width: 1200,
  height: 630,
};

function check(
  html: string = GOOD_HTML,
  picture: Partial<PictureFacts> = {},
  facts: Partial<PageFacts> = {},
) {
  return evaluate(
    {
      requestedUrl: PAGE,
      finalUrl: PAGE,
      status: 200,
      redirects: 0,
      contentType: 'text/html; charset=utf-8',
      html,
      pageBytes: byteLength(html),
      pictures: new Map([[IMAGE, { ...GOOD_PICTURE, ...picture }]]),
      ...facts,
    },
    new Date('2026-12-27T12:00:00Z'),
  );
}
const codes = (report: ReturnType<typeof check>) => report.findings.map(({ code }) => code);

test('a page made with the library is ok everywhere', () => {
  const report = check();
  expect(report.findings).toEqual([]);
  expect(report.seen).toEqual({
    title: 'Maya Chen: 112.4',
    description: 'Final · Completions 18/24 · Yards 263',
    image: IMAGE,
    card: true,
  });
  expect(Object.entries(report.platforms).filter(([, { state }]) => state !== 'ok')).toEqual([
    ['x', { state: 'notChecked', reason: 'no confirmed rules in linkylib' }],
    ['telegram', { state: 'notChecked', reason: 'no confirmed rules in linkylib' }],
    ['signal', { state: 'notChecked', reason: 'no confirmed rules in linkylib' }],
    ['teams', { state: 'notChecked', reason: 'no confirmed rules in linkylib' }],
  ]);
});

test('a shared card image missing from the media budget cannot pass Discord', () => {
  const report = check(GOOD_HTML, {}, { pictures: new Map() });
  expect(report.platforms.discord.state).toBe('notChecked');
  expect(report.platforms.whatsapp.state).toBe('notChecked');
});

describe('answer', () => {
  test.each<[string, Partial<PageFacts>]>([
    ['discord.status', { status: 404 }],
    ['discord.type', { contentType: 'application/pdf' }],
    ['discord.type', { attachment: true }],
  ])('%s is the only finding', (code, facts) => {
    const report = check(GOOD_HTML, {}, facts);
    expect(codes(report)).toEqual([code]);
    expect(report.platforms.discord.state).toBe('error');
    expect(report.platforms.whatsapp.state).toBe('notChecked');
  });

  test('no page because of redirects or time', () => {
    const bare = { requestedUrl: PAGE, finalUrl: PAGE };
    const now = new Date(0);
    expect(codes(evaluate({ ...bare, tooManyRedirects: true }, now))).toEqual(['discord.redirects']);
    const late = evaluate({ ...bare, timedOut: true }, now);
    expect(codes(late)).toEqual(['discord.time']);
    expect(late.platforms.slack).toEqual({ state: 'notChecked', reason: 'the page did not answer in time' });
  });

  test('what is not known is not called ok', () => {
    const report = evaluate({ requestedUrl: PAGE, finalUrl: PAGE, html: GOOD_HTML }, new Date(0));
    expect(report.findings).toEqual([]);
    expect(report.platforms).toMatchObject({
      discord: { state: 'notChecked' },
      whatsapp: { state: 'notChecked', reason: 'the pictures were not loaded' },
      imessage: { state: 'notChecked' },
      slack: { state: 'ok' },
    });

    const partial = evaluate(
      {
        requestedUrl: PAGE,
        finalUrl: PAGE,
        redirects: 0,
        html: GOOD_HTML,
        pageBytes: byteLength(GOOD_HTML),
        pictures: new Map([[IMAGE, { url: IMAGE, status: 200, width: 1200, height: 630 }]]),
      },
      new Date(0),
    );
    expect(partial.findings).toEqual([]);
    expect(partial.platforms.discord.state).toBe('notChecked');
    expect(partial.platforms.whatsapp).toEqual({
      state: 'notChecked',
      reason: 'the size of a picture is not known',
    });
  });

  test('redirects above limit reported even when page body is supplied', () => {
    const report = check(GOOD_HTML, {}, { redirects: 6 });
    expect(codes(report)).toEqual(['discord.redirects']);
    expect(report.platforms.discord.state).toBe('error');
  });
});

describe('tags', () => {
  test('inert templates cannot supply tags or end the real head', () => {
    const template = '<template><div><meta property="og:title" content="Ignored"></div></template>';
    const report = check(GOOD_HTML.replace('<head>', `<head>${template}`));
    expect(report.findings).toEqual([]);
    expect(report.seen.title).toBe('Maya Chen: 112.4');
  });
  const without = (property: string) =>
    GOOD_HTML.replace(new RegExp(`<meta property="${property}"[^>]*>\n`), '');

  test('tags added by JavaScript are reported once, for every app', () => {
    const report = check('<html><head><script>document.title="x"</script></head><body></body></html>');
    expect(codes(report)).toEqual(['page.tags']);
    expect(report.findings[0]?.message).toContain('JavaScript');
    for (const app of ['discord', 'whatsapp', 'imessage', 'slack', 'facebook', 'linkedin'] as const) {
      expect(report.platforms[app].state).toBe('error');
    }
  });

  test.each<[string[], string]>([
    [['page.tags'], without('og:title')],
    [['whatsapp.required', 'linkedin.required'], without('og:description')],
    [['linkedin.required'], without('og:image')],
    [['whatsapp.required'], GOOD_HTML.replace('<head>', '<head></head><body>')],
    [['whatsapp.position'], GOOD_HTML.replace('<head>', `<head><style>${'x'.repeat(300_000)}</style>`)],
    [
      ['imessage.metarefresh'],
      GOOD_HTML.replace('<head>', '<head><meta http-equiv="Refresh" content="0; url=/new">'),
    ],
    [['imessage.title'], GOOD_HTML.replace('Maya Chen: 112.4"', 'Maya Chen: 112.4 | Sunday Dimes"')],
    [['discord.sitename'], GOOD_HTML.replace('content="Sunday Dimes"', `content="${'s'.repeat(257)}"`)],
    [['discord.alt'], GOOD_HTML.replace('content="Result card"', `content="${'a'.repeat(4_097)}"`)],
    [
      ['discord.address'],
      GOOD_HTML.replace(`"og:url" content="${PAGE}"`, `"og:url" content="${PAGE}?${'x'.repeat(2_048)}"`),
    ],
    [['discord.title'], GOOD_HTML.replace('"og:title" content="', `"og:title" content="${'t'.repeat(60)}`)],
    [
      ['discord.description', 'whatsapp.description'],
      GOOD_HTML.replace('"og:description" content="', `"og:description" content="${'d'.repeat(350)}`),
    ],
  ])('%s', (expected, html) => {
    expect(codes(check(html))).toEqual(expected);
  });

  test('a page over 1 MB fails only in Messages', () => {
    const report = check(GOOD_HTML, {}, { pageBytes: 1_000_001 });
    expect(report.findings).toMatchObject([
      { code: 'imessage.page.bytes', measured: '1.1 MB', limit: '1 MB' },
    ]);
  });

  test('a title equal to the site name is fine', () => {
    expect(codes(check(GOOD_HTML.replace('Maya Chen: 112.4"', 'Sunday Dimes"')))).toEqual([]);
  });

  test('dual name and property meta tags keep og:* values', () => {
    const html = GOOD_HTML.replace('<meta property="og:title"', '<meta name="title" property="og:title"')
      .replace('<meta property="og:description"', '<meta name="description" property="og:description"')
      .replace('<meta property="og:image"', '<meta name="image" property="og:image"');
    const report = check(html);
    expect(report.findings).toEqual([]);
    expect(report.seen).toMatchObject({
      title: 'Maya Chen: 112.4',
      description: 'Final · Completions 18/24 · Yards 263',
      image: IMAGE,
    });
    expect(report.platforms.whatsapp.state).toBe('ok');
    expect(report.platforms.linkedin.state).toBe('ok');
  });

  test('image tag aliases are checked consistently', () => {
    const secure = GOOD_HTML.replace('property="og:image"', 'property="og:image:secure_url"');
    expect(codes(check(secure))).toEqual([]);
    const lateSecure = secure.replace('<head>', `<head><style>${'x'.repeat(300_000)}</style>`);
    expect(codes(check(lateSecure))).toEqual(['whatsapp.position']);
    const longSecure = secure.replace(`content="${IMAGE}"`, `content="${IMAGE}?${'x'.repeat(2_048)}"`);
    expect(codes(check(longSecure, {}, { pictures: new Map() }))).toEqual(['discord.address']);
    const twitterSrc = readTags(`<meta name="twitter:image:src" content="${IMAGE}">`);
    expect(pictureAddresses(twitterSrc)).toEqual([IMAGE]);
  });
});

describe('pictures', () => {
  test.each<[string[], Partial<PictureFacts>]>([
    [['whatsapp.image.bytes'], { bytes: 600_000 }],
    [[], { bytes: 599_999 }],
    [['whatsapp.image.bytes', 'linkedin.image.bytes'], { bytes: 5_000_001 }],
    [['whatsapp.image.bytes', 'linkedin.image.bytes', 'facebook.image.bytes'], { bytes: 8_000_001 }],
    [
      ['whatsapp.image.bytes', 'linkedin.image.bytes', 'facebook.image.bytes', 'imessage.files.bytes'],
      { bytes: 10_000_000, truncated: true },
    ],
    [['whatsapp.image.ratio', 'linkedin.image.pixels', 'facebook.image.shape'], { width: 2401, height: 600 }],
    [['imessage.image.width', 'linkedin.image.pixels', 'facebook.image.shape'], { width: 899, height: 700 }],
    [
      ['facebook.image.pixels', 'whatsapp.image.width', 'imessage.image.width', 'linkedin.image.pixels'],
      { width: 199, height: 199 },
    ],
    [['page.image'], { status: 404 }],
    [['page.image'], { status: 200, contentType: 'text/html; charset=utf-8' }],
    [['page.image'], { status: 200, contentType: 'application/json' }],
    [['page.image'], { status: 200, bytes: 0 }],
    [['page.image'], { unreachable: true, problem: 'ECONNREFUSED' }],
    [['page.image'], { tooManyRedirects: true }],
  ])('%s', (expected, picture) => {
    expect(codes(check(GOOD_HTML, picture))).toEqual(expected);
  });

  test.each(['http://', 'data:image/png;base64,AA', 'file:///etc/passwd', 'ftp://a.example/a.png'])(
    'invalid picture address %s fails with page.image even offline',
    (bad) => {
      const html = GOOD_HTML.replace(`"og:image" content="${IMAGE}"`, `"og:image" content="${bad}"`);
      const report = evaluate({ requestedUrl: PAGE, finalUrl: PAGE, html }, new Date(0));
      expect(codes(report)).toEqual(['page.image']);
      expect(report.platforms.discord.state).toBe('error');
      expect(report.platforms.whatsapp.state).toBe('error');
    },
  );

  test('aggregate preview pictures over 10 MB fail imessage.files.bytes without double counting', () => {
    const second = 'https://dimes.example/b.png';
    const html = GOOD_HTML.replace('</head>', `<meta property="og:image" content="${second}"></head>`);
    const sixMb = { ...GOOD_PICTURE, bytes: 6_000_000 };
    const aggregate = check(
      html,
      {},
      {
        pictures: new Map([
          [IMAGE, sixMb],
          [second, sixMb],
        ]),
      },
    );
    expect(aggregate.findings.filter(({ code }) => code === 'imessage.files.bytes')).toMatchObject([
      { subject: PAGE, measured: '12 MB', limit: '10 MB' },
    ]);

    const sameFileTwice = GOOD_HTML.replace(
      '</head>',
      '<meta property="og:image" content="/r/8412.png"></head>',
    );
    const deduped = check(sameFileTwice, { bytes: 6_000_000 });
    expect(deduped.findings.filter(({ code }) => code === 'imessage.files.bytes')).toEqual([]);
  });

  test('a finding explains itself', () => {
    expect(check(GOOD_HTML, { bytes: 1_200_000 }).findings[0]).toEqual({
      code: 'whatsapp.image.bytes',
      level: 'error',
      platform: 'whatsapp',
      subject: IMAGE,
      measured: '1.2 MB',
      limit: '600 KB',
      message: 'The picture file is too large.',
      fix: 'Save it as JPEG or WebP, or make it smaller.',
      source: 'https://developers.facebook.com/documentation/business-messaging/whatsapp/link-previews/',
    });
  });

  test('each of two bad pictures is named', () => {
    const second = 'https://dimes.example/b.png';
    const html = GOOD_HTML.replace('</head>', `<meta property="og:image" content="${second}"></head>`);
    const big = { ...GOOD_PICTURE, bytes: 700_000 };
    const pictures = new Map([
      [IMAGE, big],
      [second, big],
    ]);
    expect(check(html, {}, { pictures }).findings.map(({ subject }) => subject)).toEqual([IMAGE, second]);
  });

  test('a picture that cannot be measured is not called ok', () => {
    const { width: _w, height: _h, ...unmeasured } = GOOD_PICTURE;
    const pictures = new Map([
      [IMAGE, { ...unmeasured, problem: 'it is not a picture file that can be read' }],
    ]);
    const { platforms } = check(GOOD_HTML, {}, { pictures });
    expect(platforms.whatsapp).toEqual({
      state: 'notChecked',
      reason: 'a picture could not be measured: it is not a picture file that can be read',
    });
    expect(platforms.discord.state).toBe('notChecked');
    expect(platforms.slack.state).toBe('notChecked');
  });

  test('a relative address is measured too', () => {
    const html = GOOD_HTML.replace(`"og:image" content="${IMAGE}"`, '"og:image" content="/r/8412.png"');
    expect(codes(check(html, { bytes: 700_000 }))).toEqual([
      'whatsapp.image.address',
      'whatsapp.image.bytes',
    ]);
  });

  test('later alt texts and Twitter aliases still count', () => {
    const tags = `<meta property="og:image:alt" content="${'x'.repeat(4097)}"><meta name="twitter:image" content="https://a.example/${'x'.repeat(2048)}">`;
    expect(codes(check(GOOD_HTML.replace('</head>', `${tags}</head>`)))).toEqual([
      'discord.alt',
      'discord.address',
    ]);
  });

  test.each([
    ['png', 'png'],
    ['jpg', 'jpg'],
    ['gif', 'gif'],
    ['webp', 'webp'],
    ['avif', 'avif'],
  ])('%s files are measured', (ending, type) => {
    const data = readFileSync(new URL(`../fixtures/p.${ending}`, import.meta.url));
    expect(measure(data)).toMatchObject({ width: 64, height: 48 });
    expect(['heif', type]).toContain(measure(data).type);
  });

  test('only web addresses are loaded', () => {
    expect(resolveAddress('/a.png', PAGE)).toBe(new URL('/a.png', PAGE).href);
    for (const address of [
      'file:///etc/passwd',
      'data:image/png;base64,AA',
      'ftp://a.example/a.png',
      'http://',
    ])
      expect(resolveAddress(address, PAGE), address).toBeUndefined();
  });

  test('other files are not pictures, and image aliases and unsupported types are handled', () => {
    expect(measure(new TextEncoder().encode('<html>not found</html>')).problem).toBeTruthy();
    expect(measure(new Uint8Array()).problem).toBeTruthy();

    const avif = new Uint8Array(readFileSync(new URL('../fixtures/p.avif', import.meta.url)));
    avif.set(new TextEncoder().encode('avis'), 8);
    expect(measure(avif)).toEqual({ type: 'avif', width: 64, height: 48 });
    avif.set(new TextEncoder().encode('mif1'), 8);
    expect(measure(avif)).toEqual({ type: 'heif', width: 64, height: 48 });

    const psd = new Uint8Array(26);
    psd.set(new TextEncoder().encode('8BPS'), 0);
    psd[21] = 100;
    psd[25] = 100;
    expect(measure(psd)).toEqual({ type: 'psd', problem: 'unsupported picture type: psd' });
  });
});

describe('card', () => {
  const withCard = (json: string) =>
    GOOD_HTML.replace(/(component-embed" type="application\/json">).*?(<\/script>)/, `$1${json}$2`);

  test('broken JSON, size, script type and rules', () => {
    expect(codes(check(withCard('{oops')))).toEqual(['discord.card.json']);
    const text = (content: string) =>
      JSON.stringify({ component: { type: 17, components: [{ type: 10, content }] } });
    expect(codes(check(withCard(text('x'.repeat(3_000)))))).toEqual(['discord.card.bytes']);
    expect(codes(check(withCard('{"component":{"type":10,"content":"x"}}')))).toEqual(['discord.card.root']);

    const wrongType = GOOD_HTML.replace('type="application/json"', 'type="text/javascript"');
    const wrongReport = check(wrongType);
    expect(codes(wrongReport)).toEqual(['discord.card.json']);
    expect(wrongReport.platforms.discord.state).toBe('error');
    expect(wrongReport.seen.card).toBe(true);

    const missingType = GOOD_HTML.replace(' type="application/json"', '');
    expect(codes(check(missingType))).toEqual(['discord.card.json']);
  });

  test('a linked card must be on the same site and load cleanly', () => {
    expect(cardLinkAllowed('https://dimes.example/c.json', PAGE)).toBe(true);
    expect(cardLinkAllowed('https://cdn.dimes.example/c.json', PAGE)).toBe(true);
    expect(cardLinkAllowed('https://a.example/c.json', 'https://www.a.example/')).toBe(true);
    expect(cardLinkAllowed('https://evil-dimes.example/c.json', PAGE)).toBe(false);
    expect(cardLinkAllowed('https://example/c.json', PAGE)).toBe(false);
    expect(cardLinkAllowed('/c.json', PAGE)).toBe(false);
    expect(cardLinkAllowed('http://127.0.0.1.evil.example/c.json', 'http://127.0.0.1/p')).toBe(false);
    const linked = (href: string) =>
      GOOD_HTML.replace(
        /<script id.*<\/script>/,
        `<link rel="discord:component-embed" type="application/json" href="${href}">`,
      );
    expect(codes(check(linked('https://other.example/c.json')))).toEqual(['discord.card.json']);
    expect(codes(check(linked('')))).toEqual(['discord.card.json']);
    expect(check(linked('https://dimes.example/c.json')).platforms.discord.state).toBe('notChecked');
    expect(codes(check(linked('https://dimes.example/c.json'), {}, { linkedCard: { text: '{}' } }))).toEqual([
      'discord.card.root',
    ]);
    expect(codes(check(linked('https://dimes.example/c.json'), {}, { linkedCard: { status: 404 } }))).toEqual(
      ['discord.card.json'],
    );
    expect(
      codes(
        check(
          linked('https://dimes.example/c.json'),
          {},
          { linkedCard: { finalUrl: 'https://other.example/c.json', text: '{}' } },
        ),
      ),
    ).toEqual(['discord.card.json']);
    expect(
      codes(check(linked('https://dimes.example/c.json'), {}, { linkedCard: { tooManyRedirects: true } })),
    ).toEqual(['discord.card.json']);
    expect(
      codes(
        check(
          linked('https://dimes.example/c.json'),
          {},
          { linkedCard: { unreachable: true, problem: 'ECONNREFUSED' } },
        ),
      ),
    ).toEqual(['discord.card.json']);
  });
});

test('html: dual name and property meta tags keep both keys, the head ends at the first body element', () => {
  const page = readTags(
    '<meta name="og:title" property="x" content="A"><meta name="description" property="og:description" content="D"><meta name="og:site_name" property="og:site_name" content="S"><meta name="  " property="og:type" content="website"><div></div><meta property="OG:URL" content=" B ">',
  );
  expect(page.metas).toMatchObject([
    { key: 'og:title', content: 'A', inHead: true },
    { key: 'x', content: 'A', inHead: true },
    { key: 'description', content: 'D', inHead: true },
    { key: 'og:description', content: 'D', inHead: true },
    { key: 'og:site_name', content: 'S', inHead: true },
    { key: 'og:type', content: 'website', inHead: true },
    { key: 'og:url', content: 'B', inHead: false },
  ]);
});

test('sizes never look equal to the limit they break', () => {
  expect(readableBytes(600_001, 600_000)).toBe('600.1 KB');
  expect(readableBytes(999)).toBe('999 bytes');
  expect(readableBytes(1_200_000)).toBe('1.2 MB');
});

test('the printed report is stable and cannot control the terminal', async () => {
  const html = GOOD_HTML.replace('Maya Chen: 112.4"', 'Maya\u001b[31m Chen"');
  const text = printReport(check(html, { bytes: 1_200_000 }));
  expect(text).not.toContain('\u001b');
  await expect(text).toMatchFileSnapshot('../golden/report.txt');
});
