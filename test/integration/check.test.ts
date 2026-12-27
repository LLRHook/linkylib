import { execFile } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createServer, type RequestListener, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { loadPage } from '../../src/cli/fetch.ts';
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
  '/endless': (_, response) => endless(response, 'text/html'),
  '/endless-picture': (_, response) => html(response, page('/endless-picture', '/endless.png')),
  '/silent': () => {},
  '/silent-picture': (_, response) => html(response, page('/silent-picture', '/silent')),
  '/linked': (_, response) =>
    html(
      response,
      page('/linked').replace(
        /<script id[\s\S]*<\/script>/,
        `<link rel="discord:component-embed" type="application/json" href="${origin}/card.json">`,
      ),
    ),
  '/card.json': (_, response) => send(response, 200, 'application/json', '{"component":{"type":10}}'),
  '/ok.png': (_, response) => send(response, 200, 'image/png', picture(50_000)),
  '/heavy.png': (_, response) => send(response, 200, 'image/png', picture(1_200_000)),
  '/small.png': (_, response) => send(response, 200, 'image/png', picture(9_000, 600, 400)),
  '/endless.png': (_, response) => endless(response, 'image/png'),
};

const server = createServer((request, response) => {
  const path = request.url ?? '/';
  seen.push({ path, agent: request.headers['user-agent'] });
  const route = Object.hasOwn(routes, path) ? routes[path] : undefined;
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

  test.each([
    ['/gone', 'discord.status', 'status 404'],
    ['/script', 'page.tags', 'JavaScript'],
    ['/heavy', 'whatsapp.image.bytes', '1.2 MB, limit 600 KB'],
    ['/lost', 'page.image', 'status 404'],
    ['/loop', 'discord.redirects', 'more than 5 redirects'],
    ['/file', 'discord.type', 'application/pdf'],
    ['/linked', 'discord.card.root', 'exactly one container'],
    ['/endless', 'imessage.page.bytes', 'more than 5 MB'],
    ['/endless-picture', 'imessage.files.bytes', 'more than 10 MB'],
  ])('%s fails with %s', async (path, code, text) => {
    const result = await command('check', `${origin}${path}`);
    expect(result.out).toContain(`Rule:  ${code}, https://`);
    expect(result.out).toContain(text);
    expect(result.code).toBe(1);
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
