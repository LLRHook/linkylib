// Browser verification uses only local files and fake share targets.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { AxeBuilder } from '@axe-core/playwright';
import { chromium, firefox, webkit } from 'playwright';
import { examples } from '../demo/pages.ts';

const base = 'https://demo.example/';
const engine = process.argv[2] ?? 'chromium';
assert(['chromium', 'firefox', 'webkit'].includes(engine), `Unknown browser ${engine}`);
const browser = await { chromium, firefox, webkit }[engine].launch();
const folder = mkdtempSync(join(tmpdir(), 'linkylib-browser-'));
try {
  execFileSync(process.execPath, ['demo/build.mjs'], {
    env: { ...process.env, DEMO_BASE_URL: base, DEMO_OUTPUT_URL: `${pathToFileURL(folder).href}/` },
  });
  const context = await browser.newContext({ viewport: { width: 390, height: 840 } });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await context.route('**/*', async (route) => {
    const { origin, pathname } = new URL(route.request().url());
    if (origin !== new URL(base).origin) return route.abort();
    if (pathname === '/share/')
      return route.fulfill({
        contentType: 'text/html',
        body: `<!doctype html><html lang="en"><head><title>Share a public page</title>
        <link rel="canonical" href="${base}article/?utm_source=demo"></head>
        <body><main><h1>Public article</h1><button type="button">Share</button></main>
        <script type="module">
        import {attachShare} from '/dist/share.js';
        window.disconnect=attachShare(document.querySelector('button'));
        </script></body></html>`,
      });
    if (/^\/dist\/[\w.-]+\.js$/.test(pathname)) {
      return route.fulfill({ contentType: 'text/javascript', body: readFileSync(pathname.slice(1)) });
    }
    if (pathname === '/match.jpg') return route.fulfill({ path: join(folder, 'match.jpg') });
    if (/^\/(?:[a-z]+\/)?$/.test(pathname))
      return route.fulfill({ path: join(folder, pathname, 'index.html') });
    return route.abort();
  });
  const audit = async (name) => {
    const { violations } = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze();
    assert.deepEqual(
      violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
      [],
      name,
    );
    console.log(name, 'zero axe A/AA violations');
  };
  for (const path of ['', 'match/', ...examples(base).map(({ kind }) => `${kind}/`)]) {
    await page.goto(base + path);
    if (path) {
      await page.locator('summary').focus();
      await page.keyboard.press('Enter');
      assert.equal(await page.locator('details[open]').count(), 1);
      await page.keyboard.press('Tab');
      assert.equal(await page.locator('pre:focus').count(), 1);
    }
    await audit(path || 'home');
  }
  await page.addInitScript(() => {
    // Never invoke a real share sheet or change the user's clipboard.
    Object.defineProperty(navigator, 'share', { configurable: true, value: undefined });
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        async writeText(url) {
          window.copied = { url, active: navigator.userActivation.isActive };
        },
      },
    });
  });
  await page.goto(`${base}share/`);
  await page.keyboard.press('Tab');
  assert.equal(await page.locator('button:focus').count(), 1);
  await page.keyboard.press('Enter');
  const status = page.getByRole('status');
  await status.filter({ hasText: 'Link copied' }).waitFor({ timeout: 3000 });
  assert.deepEqual(await page.evaluate(() => window.copied), { url: `${base}article/`, active: true });
  assert.match(await page.locator('main').ariaSnapshot(), /status[\s\S]*Link copied/);
  await audit('share');
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'share', {
      value: async (data) => {
        window.menu = { ...data, active: navigator.userActivation.isActive };
        throw new DOMException('Dismissed', 'AbortError');
      },
    });
  });
  await page.keyboard.press('Space');
  assert.deepEqual(await page.evaluate(() => window.menu), { url: `${base}article/`, active: true });
  assert.equal(await status.textContent(), '');
  await page.evaluate(() => window.disconnect());
  assert.equal(await status.count(), 0);
  assert.deepEqual(errors, []);
  console.log(
    engine,
    browser.version(),
    'keyboard, activation, accessible status, cancellation and cleanup passed.',
  );
} finally {
  await browser.close();
  rmSync(folder, { recursive: true, force: true });
}
