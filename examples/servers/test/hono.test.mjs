import assert from 'node:assert/strict';
import test from 'node:test';
import { serve } from '@hono/node-server';
import { createHonoApp } from '../hono/app.mjs';
import { KINDS } from '../shared/pages.mjs';
import { checkStrictUrl } from './check.mjs';

test('Hono loopback HTTP pages pass strict linkylib CLI checks for all six known app states', async () => {
  let baseUrl = '';
  const app = createHonoApp(() => baseUrl);
  const server = await new Promise((resolve) => {
    const instance = serve({ fetch: app.fetch, hostname: '127.0.0.1', port: 0 }, () => resolve(instance));
  });

  try {
    const address = server.address();
    assert.ok(address && typeof address === 'object');
    baseUrl = `http://127.0.0.1:${address.port}`;

    const indexResponse = await fetch(`${baseUrl}/`);
    assert.equal(indexResponse.status, 200);
    const indexHtml = await indexResponse.text();
    for (const kind of KINDS) {
      assert.ok(indexHtml.includes(`href="/${kind}/"`), `index missing link to /${kind}/`);
    }

    const imageResponse = await fetch(`${baseUrl}/match.jpg`);
    assert.equal(imageResponse.status, 200);
    assert.match(imageResponse.headers.get('content-type') ?? '', /^image\/jpeg\b/);

    const missingResponse = await fetch(`${baseUrl}/does-not-exist`);
    assert.equal(missingResponse.status, 404);

    for (const kind of KINDS) {
      await checkStrictUrl(`${baseUrl}/${kind}/`, `${baseUrl}/match.jpg`);
    }
  } finally {
    server.close();
    server.closeAllConnections();
  }
});
