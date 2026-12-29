import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { Miniflare } from 'miniflare';
import { KINDS } from '../shared/pages.mjs';
import { bundleWorker } from '../worker/bundle.mjs';
import { checkStrictUrl } from './check.mjs';

const GOLDEN_FILES = [
  'match-solo.html',
  'match-full.html',
  'generic.html',
  'page-generic.html',
  'page-article.html',
  'page-product.html',
  'page-event.html',
  'page-video.html',
  'page-profile.html',
];

const readGolden = (name) => readFileSync(new URL(`../../../test/golden/${name}`, import.meta.url), 'utf8');

test('linkylib core matches all 9 golden fixtures inside local workerd (Miniflare)', async () => {
  const script = await bundleWorker(new URL('../worker/portable.mjs', import.meta.url));
  const mf = new Miniflare({
    host: '127.0.0.1',
    port: 0,
    enableDevRegistry: false,
    workers: [
      {
        config: {
          name: 'linkylib-portable',
          compatibilityDate: '2026-12-01',
          manifest: {
            mainModule: 'index.mjs',
            modules: {
              'index.mjs': { type: 'esm', contents: script },
            },
          },
        },
      },
    ],
  });

  try {
    const response = await mf.dispatchFetch('http://worker.example/');
    assert.equal(response.status, 200);
    const payload = await response.json();

    assert.equal(payload.runtime, 'Cloudflare-Workers');
    assert.equal(payload.hasWebSocketPair, true);
    assert.deepEqual(Object.keys(payload.fixtures).sort(), [...GOLDEN_FILES].sort());

    for (const name of GOLDEN_FILES) {
      assert.equal(
        payload.fixtures[name].trimEnd(),
        readGolden(name).trimEnd(),
        `${name} differs inside Cloudflare Workers (workerd)`,
      );
    }
  } finally {
    await mf.dispose();
  }
});

test('Cloudflare Worker loopback HTTP pages pass strict linkylib CLI checks for all six known app states', async () => {
  const script = await bundleWorker(new URL('../worker/app.mjs', import.meta.url));
  const mf = new Miniflare({
    host: '127.0.0.1',
    port: 0,
    enableDevRegistry: false,
    workers: [
      {
        config: {
          name: 'linkylib-worker-example',
          compatibilityDate: '2026-12-01',
          manifest: {
            mainModule: 'index.mjs',
            modules: {
              'index.mjs': { type: 'esm', contents: script },
            },
          },
        },
      },
    ],
  });

  try {
    const url = await mf.ready;
    const baseUrl = url.origin;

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
    await mf.dispose();
  }
});
