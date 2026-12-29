import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { copyFile, mkdir, readFile, rm } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, sep } from 'node:path';
import { after, before, describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { preview } from 'linkylib';
import { article } from './page.mjs';

const here = fileURLToPath(new URL('.', import.meta.url));
const cli = join(here, '..', '..', 'dist', 'cli.js');
const bin = (...parts) => join(here, 'node_modules', ...parts);
const CHECKED = ['discord', 'whatsapp', 'imessage', 'slack', 'facebook', 'linkedin'];
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.css': 'text/css',
};

const sites = [
  {
    name: 'astro',
    command: [bin('astro', 'bin', 'astro.mjs'), 'build'],
    output: ['dist'],
    mark: 'content="Astro v',
  },
  {
    name: 'sveltekit',
    command: [bin('vite', 'bin', 'vite.js'), 'build'],
    output: ['build'],
    mark: '__sveltekit_',
  },
  {
    name: 'nuxt',
    command: [bin('nuxt', 'bin', 'nuxt.mjs'), 'generate'],
    output: ['.output', 'public'],
    mark: 'id="__nuxt"',
  },
];

/** Runs a Node script to its end and collects what it printed. */
function run(args, options = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, args, { cwd: here, stdio: ['ignore', 'pipe', 'pipe'], ...options });
    let stdout = '';
    let stderr = '';
    child.stdout.setEncoding('utf8').on('data', (text) => {
      stdout += text;
    });
    child.stderr.setEncoding('utf8').on('data', (text) => {
      stderr += text;
    });
    child.on('error', reject);
    child.on('close', (code) => resolve({ code, stdout, stderr }));
  });
}

/** Serves the files of one folder on a free loopback port. */
async function serve(root) {
  const server = createServer(async (request, response) => {
    try {
      const { pathname } = new URL(request.url, 'http://localhost');
      const path = join(
        root,
        decodeURIComponent(pathname.endsWith('/') ? `${pathname}index.html` : pathname),
      );
      if (!path.startsWith(root + sep)) throw new Error('outside the folder');
      const body = await readFile(path);
      response
        .writeHead(200, { 'content-type': TYPES[extname(path)] ?? 'application/octet-stream' })
        .end(body);
    } catch {
      response.writeHead(404, { 'content-type': 'text/plain' }).end('Not found');
    }
  });
  await new Promise((resolve, reject) => server.on('error', reject).listen(0, '127.0.0.1', resolve));
  return { server, url: `http://127.0.0.1:${server.address().port}/` };
}

// The sites do not depend on each other, so they build at the same time.
describe('sites', { concurrency: true }, () => {
  for (const { name, command, output, mark } of sites) {
    describe(name, () => {
      let server;
      let url;

      before(
        async () => {
          const folder = join(here, name);
          const root = join(folder, ...output);
          const assets = join(folder, name === 'sveltekit' ? 'static' : 'public');
          await mkdir(assets, { recursive: true });
          await copyFile(join(here, '..', '..', 'demo', 'match.jpg'), join(assets, 'match.jpg'));
          await rm(join(folder, output[0]), { recursive: true, force: true });
          // The address goes into the built pages, so the port has to be known first.
          ({ server, url } = await serve(root));
          const built = await run(command, {
            cwd: folder,
            timeout: 240_000,
            env: {
              ...process.env,
              NODE_ENV: 'production',
              SITE_URL: new URL(url).origin,
              ASTRO_TELEMETRY_DISABLED: '1',
              NUXT_TELEMETRY_DISABLED: '1',
            },
          });
          assert.equal(built.code, 0, `${name} did not build\n${built.stdout}\n${built.stderr}`);
        },
        { timeout: 300_000 },
      );

      after(() => {
        server?.closeAllConnections();
        server?.close();
      });

      test('serves the page that the framework built, with the card unchanged', async () => {
        const html = await (await fetch(url)).text();
        assert.ok(html.includes(mark), `no sign of ${name} in the page`);
        const { card, tags, issues } = preview(article(url));
        assert.deepEqual(issues, []);
        assert.ok(card, 'the example has no card');
        // Frameworks may escape the JSON differently or reorder attributes; the parsed card must be the same.
        const { attributes, content } = tags.find(({ tag }) => tag === 'script');
        const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)].filter(([, written]) =>
          written.includes(`id="${attributes.id}"`),
        );
        assert.equal(scripts.length, 1, 'the page must hold the card once');
        assert.deepEqual(JSON.parse(scripts[0][2]), JSON.parse(content));
      });

      test('passes the strict check for all six apps', async () => {
        const { code, stdout, stderr } = await run([cli, 'check', url, '--strict', '--json'], {
          timeout: 60_000,
        });
        assert.equal(code, 0, stdout + stderr);
        const report = JSON.parse(stdout);
        const states = Object.fromEntries(CHECKED.map((app) => [app, report.platforms[app].state]));
        assert.deepEqual(states, Object.fromEntries(CHECKED.map((app) => [app, 'ok'])));
        assert.deepEqual(report.findings, []);
        const { title, description, image } = article(url);
        assert.deepEqual(report.seen, { card: true, title, description, image: image.url });
      });
    });
  }
});
