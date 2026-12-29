import { execFile } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createServer, type RequestListener, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { loadPage } from '../../src/cli/fetch.ts';
import { run } from '../../src/cli/run.ts';
import { type MatchInput, preview } from '../../src/index.ts';
import { SITE, SOLO } from '../samples.ts';

const png = readFileSync(new URL('../fixtures/p.png', import.meta.url));
/** A real PNG header with the wanted pixel size, padded to the wanted file size. */
function picture(bytes: number, width = 1200, height = 630): Buffer {
  const file = Buffer.alloc(bytes);
  png.copy(file);
  file.writeUInt32BE(width, 16);
  file.writeUInt32BE(height, 20);
  return file;
}

let origin = '';
const seen: { path: string; agent: string | undefined }[] = [];

function page(
  path: string,
  image = '/ok.png',
  wrap = (html: string) => `<html><head>${html}</head></html>`,
): string {
  const input: MatchInput = {
    ...SOLO,
    url: `${origin}${path}`,
    image: { url: `${origin}${image}`, width: 1200, height: 630, alt: 'Result card' },
  };
  return wrap(preview(input, SITE).html);
}
const send = (response: ServerResponse, status: number, type: string, body: string | Buffer = ''): void => {
  response.writeHead(status, { 'content-type': type }).end(body);
};
const html = (response: ServerResponse, body: string, status = 200): void =>
  send(response, status, 'text/html; charset=utf-8', body);

function endless(response: ServerResponse, type: string): void {
  response.writeHead(200, { 'content-type': type });
  const chunk = Buffer.alloc(1_000_000, 'x');
  const more = (): void => {
    while (!response.destroyed && response.write(chunk));
  };
  response.on('drain', more).on('error', () => {});
  more();
}

const routes: Record<string, RequestListener> = {
  '/good': (_, response) => html(response, page('/good')),
  '/moved': (_, response) => void response.writeHead(302, { location: '/good' }).end(),
  '/loop': (_, response) => void response.writeHead(302, { location: '/loop' }).end(),
  '/gone': (_, response) => html(response, page('/gone'), 404),
  '/script': (_, response) => html(response, '<html><head><script src="/app.js"></script></head></html>'),
  '/heavy': (_, response) => html(response, page('/heavy', '/heavy.png')),
  '/lost': (_, response) => html(response, page('/lost', '/none.png')),
  '/small': (_, response) => html(response, page('/small', '/small.png')),
  '/file': (_, response) => send(response, 200, 'application/pdf', '%PDF'),
  '/non-html-meta': (_, response) =>
    send(
      response,
      200,
      'application/json',
      JSON.stringify({ meta: `<meta property="og:image" content="${origin}/ok.png">` }),
    ),
  '/endless': (_, response) => endless(response, 'text/html'),
  '/endless-picture': (_, response) => html(response, page('/endless-picture', '/endless.png')),
  '/silent': () => {},
  '/silent-picture': (_, response) => html(response, page('/silent-picture', '/silent')),
  '/pic-html': (_, response) => html(response, page('/pic-html', '/html-as-pic')),
  '/html-as-pic': (_, response) =>
    html(response, '<html><body><svg width="1200" height="630"></svg></body></html>'),
  '/pic-loop': (_, response) => html(response, page('/pic-loop', '/loop')),
  '/pic-corrupt': (_, response) => html(response, page('/pic-corrupt', '/corrupt.png')),
  '/corrupt.png': (_, response) => send(response, 200, 'image/png', 'unreadable'),
  '/video-page': (request, response) => {
    const file = request.url?.split('=')[1];
    const result = preview({
      kind: 'video',
      title: 'Demo',
      url: origin,
      image: { url: `${origin}/ok.png`, alt: 'Still' },
      file: { url: `${origin}/${file}`, type: 'video/mp4', alt: 'Demo' },
    });
    html(response, result.html);
  },
  '/v': (_, response) => send(response, 200, 'video/mp4; codecs=avc1', 'video bytes'),
  '/empty.mp4': (_, response) => send(response, 200, 'video/mp4'),
  '/unsupported-picture': (_, response) =>
    html(
      response,
      preview({
        kind: 'generic',
        url: origin,
        title: 'Example',
        image: { url: `${origin}/vector` },
        card: false,
      }).html,
    ),
  '/vector': (_, response) => send(response, 200, 'image/svg+xml', '<svg width="1200" height="630"></svg>'),
  '/card-picture': (_, response) =>
    html(
      response,
      page('/card-picture').replace(`"url":"${origin}/ok.png"`, `"url":"${origin}/missing.png"`),
    ),
  '/pic-invalid': (_, response) =>
    html(response, page('/pic-invalid').replace(`${origin}/ok.png`, 'http://')),
  '/pic-unreachable': (_, response) =>
    html(response, page('/pic-unreachable').replace(`${origin}/ok.png`, 'http://127.0.0.1:1/nope.png')),
  '/bad-card-type': (_, response) =>
    html(response, page('/bad-card-type').replace('type="application/json"', 'type="text/javascript"')),
  '/dual-meta': (_, response) =>
    html(
      response,
      page('/dual-meta').replace(
        '<meta property="og:description"',
        '<meta name="description" property="og:description"',
      ),
    ),
  '/linked': (_, response) =>
    html(
      response,
      page('/linked').replace(
        /<script id[\s\S]*<\/script>/,
        `<link rel="discord:component-embed" type="application/json" href="${origin}/card.json">`,
      ),
    ),
  '/linked-loop': (_, response) =>
    html(
      response,
      page('/linked-loop').replace(
        /<script id[\s\S]*<\/script>/,
        `<link rel="discord:component-embed" href="${origin}/loop">`,
      ),
    ),
  '/linked-missing': (_, response) =>
    html(
      response,
      page('/linked-missing').replace(
        /<script id[\s\S]*<\/script>/,
        '<link rel="discord:component-embed" href="http://127.0.0.1:1/none.json">',
      ),
    ),
  '/linked-404': (_, response) =>
    html(
      response,
      page('/linked-404').replace(
        /<script id[\s\S]*<\/script>/,
        `<link rel="discord:component-embed" type="application/json" href="${origin}/missing-card.json">`,
      ),
    ),
  '/linked-offsite': (_, response) =>
    html(
      response,
      page('/linked-offsite').replace(
        /<script id[\s\S]*<\/script>/,
        `<link rel="discord:component-embed" type="application/json" href="${origin}/card-offsite">`,
      ),
    ),
  '/card-offsite': (_, response) =>
    void response.writeHead(302, { location: 'http://other.example/card.json' }).end(),
  '/card.json': (_, response) => send(response, 200, 'application/json', '{"component":{"type":10}}'),
  '/ok.png': (_, response) => send(response, 200, 'image/png', picture(50_000)),
  '/heavy.png': (_, response) => send(response, 200, 'image/png', picture(1_200_000)),
  '/small.png': (_, response) => send(response, 200, 'image/png', picture(9_000, 600, 400)),
  '/endless.png': (_, response) => endless(response, 'image/png'),
};

const server = createServer((request, response) => {
  const path = request.url ?? '/';
  seen.push({ path, agent: request.headers['user-agent'] });
  const key = path.split('?')[0] ?? path;
  const route = Object.hasOwn(routes, key) ? routes[key] : undefined;
  if (route) route(request, response);
  else send(response, 404, 'text/plain', 'not found');
});

beforeAll(async () => {
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => {
  server.closeAllConnections();
  server.close();
});

const command = (...args: string[]) =>
  new Promise<{ code: number; out: string; err: string }>((resolve) => {
    execFile(process.execPath, ['dist/cli.js', ...args], (error, out, err) => {
      resolve({ code: error ? Number(error.code) : 0, out, err });
    });
  });

describe('linkylib check', () => {
  test('a correct page is ok and exits with 0', async () => {
    const { code, out, err } = await command('check', `${origin}/good`);
    expect(out).toContain('0 errors, 0 warnings. Based on published rules, not on a real post.');
    expect(out).toMatch(/Discord +ok\nWhatsApp +ok\niMessage +ok\nSlack +ok\nFacebook +ok\nLinkedIn +ok/);
    expect({ code, err }).toEqual({ code: 0, err: '' });
  });

  test('one redirect is followed', async () => {
    const { code, out } = await command('check', `${origin}/moved`);
    expect(code).toBe(0);
    expect(out).toContain(`Reached ${origin}/good`);
  });

  test('a gallery video without a file extension is fetched and accepted by MIME', async () => {
    const { code, out } = await command('check', `${origin}/video-page?file=v`, '--json');
    expect(seen.some(({ path }) => path === '/v')).toBe(true);
    expect(JSON.parse(out).platforms.discord.state).toBe('ok');
    expect(code).toBe(0);
  });

  test.each([
    ['/gone', 'discord.status', 'status 404'],
    ['/script', 'page.tags', 'JavaScript'],
    ['/heavy', 'whatsapp.image.bytes', '1.2 MB, limit 600 KB'],
    ['/lost', 'page.image', 'status 404'],
    ['/loop', 'discord.redirects', 'more than 5 redirects'],
    ['/file', 'discord.type', 'application/pdf'],
    ['/linked', 'discord.card.root', 'exactly one container'],
    ['/linked-404', 'discord.card.json', 'status 404'],
    ['/linked-offsite', 'discord.card.json', 'redirects off this site'],
    ['/bad-card-type', 'discord.card.json', 'unsupported type'],
    ['/pic-html', 'page.image', 'text/html'],
    ['/pic-loop', 'page.image', 'more than 5 redirects'],
    ['/card-picture', 'discord.card.media', 'status 404'],
    ['/video-page?file=gone.mp4', 'discord.card.media', 'status 404'],
    ['/video-page?file=empty.mp4', 'discord.card.media', '0 bytes'],
    ['/unsupported-picture', 'page.image', 'svg'],
    ['/pic-invalid', 'page.image', 'not a usable http or https address'],
    ['/pic-unreachable', 'page.image', 'could not be reached'],
    ['/endless', 'imessage.page.bytes', 'more than 5 MB'],
    ['/endless-picture', 'imessage.files.bytes', 'more than 10 MB'],
  ])('%s fails with %s', async (path, code, text) => {
    const result = await command('check', `${origin}${path}`);
    expect(result.out).toContain(`Rule:  ${code}, https://`);
    expect(result.out).toContain(text);
    expect(result.code).toBe(1);
  });

  test('dual name and property meta tags pass', async () => {
    const { code, out } = await command('check', `${origin}/dual-meta`);
    expect(code).toBe(0);
    expect(out).toContain('0 errors, 0 warnings.');
  });

  test.each([
    '/good',
    '/gone',
    '/linked',
    '/linked-offsite',
    '/linked-loop',
    '/linked-missing',
    '/video-page?file=v',
    '/video-page?file=gone.mp4',
    '/video-page?file=empty.mp4',
    '/unsupported-picture',
    '/linked-404',
    '/loop',
    '/pic-html',
    '/pic-loop',
    '/pic-unreachable',
    '/pic-corrupt',
    '/card-picture',
    '/non-html-meta',
    '/small',
    '/moved',
  ])('JSON and text reports agree on %s', async (path) => {
    const target = `${origin}${path}`;
    let out = '';
    const io = {
      out: (text: string) => {
        out = text;
      },
      err: (message: string) => {
        throw new Error(message);
      },
    };
    const code = await run(['check', target, '--json', '--strict'], io);
    const report = JSON.parse(out);
    expect(report.url).toBe(target);
    if (path === '/pic-corrupt') expect(report.platforms.discord.state).toBe('notChecked');
    if (path === '/linked-loop' || path === '/linked-missing') {
      expect(code).toBe(1);
      expect(report.findings).toMatchObject([{ code: 'discord.card.json' }]);
    }
    expect(await run(['check', target, '--strict'], io)).toBe(code);
    for (const finding of report.findings) expect(out).toContain(finding.code);
  });

  test('non-HTML responses do not trigger picture requests', async () => {
    seen.length = 0;
    const { code, out } = await command('check', `${origin}/non-html-meta`);
    expect(code).toBe(1);
    expect(out).toContain('Rule:  discord.type');
    expect(seen.map(({ path }) => path)).toEqual(['/non-html-meta']);
  });

  test('warnings fail only with --strict', async () => {
    const [plain, strict] = await Promise.all([
      command('check', `${origin}/small`),
      command('check', `${origin}/small`, '--strict'),
    ]);
    expect(plain.out).toContain('0 errors, 2 warnings.');
    expect(plain.code).toBe(0);
    expect(strict.code).toBe(1);
  });

  test('what cannot run exits with 2', async () => {
    let message = '';
    const exit = await run(['check', 'http://127.0.0.1:1/', '--json'], {
      out: () => {
        throw new Error('Unexpected report');
      },
      err: (text) => {
        message = text;
      },
    });
    expect(exit).toBe(2);
    expect(message).toContain('Could not reach');
    const results = await Promise.all([
      command('check'),
      command('check', 'example.com'),
      command('check', `${origin}/good`, '--nope'),
      command('check', 'http://127.0.0.1:1/'),
    ]);
    expect(results.map(({ code }) => code)).toEqual([2, 2, 2, 2]);
    expect(results.every(({ out, err }) => out === '' && err !== '')).toBe(true);
  });

  test('only the page and its pictures are asked for, under our own name', async () => {
    seen.length = 0;
    await command('check', `${origin}/good`);
    expect(seen.map(({ path }) => path)).toEqual(['/good', '/ok.png']);
    expect(seen.every(({ agent }) => /^linkylib-check\/\d/.test(agent ?? ''))).toBe(true);
  });

  test('a server that never answers ends the check within 15 s (NFR-004)', async () => {
    const start = performance.now();
    const { code, out } = await command('check', `${origin}/silent`);
    expect(performance.now() - start).toBeLessThan(15_000);
    expect(out).toContain('discord.time');
    expect(code).toBe(1);
  });

  test('a picture that never loads uses up the same time budget', async () => {
    const facts = await loadPage(`${origin}/silent-picture`, 500);
    expect(facts.timedOut).toBe(true);
    expect([...(facts.pictures?.values() ?? [])]).toMatchObject([{ problem: 'it did not load in time' }]);
  });
});
