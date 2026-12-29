import { Readable } from 'node:stream';
import { afterEach, expect, test, vi } from 'vitest';
import { checkHtml } from '../../src/check/index.ts';
import { run } from '../../src/cli/run.ts';
import { preview, VERSION } from '../../src/index.ts';
import { GENERIC, SOLO } from '../samples.ts';

const url = SOLO.url;
const html = preview(SOLO).html;

afterEach(() => vi.unstubAllGlobals());

test('checkHtml never fetches images or a linked card (FR-040)', () => {
  const fetch = vi.fn();
  vi.stubGlobal('fetch', fetch);
  const card = '<link rel="discord:component-embed" href="https://dimes.example/card.json">';
  const report = checkHtml(preview({ ...SOLO, card: false }).html + card, { url });
  expect(report).toMatchObject({
    url,
    finalUrl: url,
    version: VERSION,
    findings: [],
    platforms: {
      discord: { state: 'notChecked' },
      whatsapp: { state: 'notChecked' },
      slack: { state: 'ok' },
    },
    seen: { card: true, image: SOLO.image?.url },
  });
  const { image: _, ...without } = SOLO;
  expect(checkHtml(preview(without).html, { url }).findings).toContainEqual(
    expect.objectContaining({ code: 'linkedin.required', subject: 'og:image' }),
  );
  expect(fetch).not.toHaveBeenCalled();
  expect(() => checkHtml(html, { url: 'file:///local.html' })).toThrow(TypeError);
});

test('omitting the page link keeps the two required URL findings visible', () => {
  const result = checkHtml(preview(GENERIC).html, { url: GENERIC.url });
  expect(result.findings).toMatchObject([
    { code: 'whatsapp.required', subject: 'og:url' },
    { code: 'linkedin.required', subject: 'og:url' },
  ]);
});

async function cli(bytes: Uint8Array, ...args: string[]) {
  let out = '';
  let err = '';
  const code = await run(['check', ...args], {
    stdin: Readable.from([bytes]),
    out: (text) => {
      out += text;
    },
    err: (text) => {
      err += text;
    },
  });
  return { out, err, code };
}

test('standard input, strict warnings and clean JSON output', async () => {
  const data = Buffer.from(
    `${html.replace('Maya Chen:', 'Sunday Dimes | Maya Chen:')}<meta property="og:site_name" content="Sunday Dimes">`,
  );
  const args = ['-', '--url', url, '--json'];
  expect((await cli(data, ...args)).code).toBe(0);
  const { code, out, err } = await cli(data, '--strict', ...args);
  expect({ code, err }).toEqual({ code: 1, err: '' });
  expect(JSON.parse(out).findings).toMatchObject([{ code: 'imessage.title', level: 'warning' }]);
});

test('invalid and ambiguous check arguments, unreadable files and malformed input exit 2', async () => {
  for (const args of [
    ['-'],
    ['-', '--url', '/bad'],
    ['-', '--url', url, '--url', GENERIC.url],
    [url, '--url', url],
    ['--url'],
    ['missing.html', '--url', url],
    ['--bogus', url],
    [url, url],
  ]) {
    expect(await cli(Buffer.from(html), ...args)).toMatchObject({ code: 2, out: '' });
  }
  for (const bytes of [Buffer.alloc(5_000_001), Buffer.from([0xff])]) {
    expect(await cli(bytes, '-', '--url', url)).toMatchObject({ code: 2, out: '' });
  }
});
