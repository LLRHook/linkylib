import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const execute = promisify(execFile);
const next = createRequire(import.meta.url).resolve('next/dist/bin/next');
const image = readFileSync(new URL('../../demo/match.jpg', import.meta.url));
let page;
const server = createServer((request, response) => {
  if (request.url === '/match.jpg')
    return response.writeHead(200, { 'content-type': 'image/jpeg' }).end(image);
  if (request.url !== '/' || !page) return response.writeHead(404).end();
  response.writeHead(200, { 'content-type': 'text/html' }).end(page);
});
try {
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const url = `http://127.0.0.1:${server.address().port}/`;
  const { stdout, stderr } = await execute(process.execPath, [next, 'build', '--webpack'], {
    cwd: fileURLToPath(new URL('.', import.meta.url)),
    env: { ...process.env, NEXT_TELEMETRY_DISABLED: '1', EXAMPLE_URL: url },
  });
  console.log(stdout);
  if (stderr) console.warn(stderr);
  page = readFileSync(new URL('./out/index.html', import.meta.url), 'utf8');
  const head = page.split('</head>')[0];
  assert(head.includes(`property="og:url" content="${url}"`));
  assert(head.includes('name="theme-color" content="#328983"'));
  const cli = fileURLToPath(new URL('../../dist/cli.js', import.meta.url));
  const result = await execute(process.execPath, [cli, 'check', url, '--strict', '--json']);
  const report = JSON.parse(result.stdout);
  assert.equal(report.seen.card, true);
  assert.equal(report.seen.title, 'Visit Harbor Park');
  assert.deepEqual(report.findings, []);
  for (const name of ['discord', 'whatsapp', 'imessage', 'slack', 'facebook', 'linkedin']) {
    assert.equal(report.platforms[name].state, 'ok', name);
  }
  console.log('Next App Router export passed the strict HTTP check without hydration.');
} finally {
  server.close();
  server.closeAllConnections();
}
