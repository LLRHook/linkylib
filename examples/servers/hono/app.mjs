import { readFileSync } from 'node:fs';
import { Hono } from 'hono';
import { KINDS, renderIndex, renderPage } from '../shared/pages.mjs';

const matchJpg = readFileSync(new URL('../../../demo/match.jpg', import.meta.url));

/** Creates the runnable Hono application serving synthetic linkylib pages. */
export function createHonoApp(getBaseUrl) {
  const app = new Hono();

  app.get('/', (c) => c.html(renderIndex('Hono')));

  app.get('/match.jpg', (c) => c.body(matchJpg, 200, { 'content-type': 'image/jpeg' }));

  for (const kind of KINDS) {
    app.get(`/${kind}`, (c) => c.redirect(`/${kind}/`, 308));
    app.get(`/${kind}/`, (c) => c.html(renderPage('Hono', getBaseUrl(), kind)));
  }

  return app;
}
