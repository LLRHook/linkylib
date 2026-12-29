import { readFileSync } from 'node:fs';
import express from 'express';
import { KINDS, renderIndex, renderPage } from '../shared/pages.mjs';

const matchJpg = readFileSync(new URL('../../../demo/match.jpg', import.meta.url));

/** Creates the runnable Express 5 application serving synthetic linkylib pages. */
export function createExpressApp(getBaseUrl) {
  const app = express();
  app.disable('x-powered-by');
  app.set('strict routing', true);

  app.get('/', (_req, res) => {
    res.type('text/html; charset=utf-8').send(renderIndex('Express'));
  });

  app.get('/match.jpg', (_req, res) => {
    res.type('image/jpeg').send(matchJpg);
  });

  for (const kind of KINDS) {
    app.get(`/${kind}`, (_req, res) => {
      res.redirect(308, `/${kind}/`);
    });
    app.get(`/${kind}/`, (_req, res) => {
      res.type('text/html; charset=utf-8').send(renderPage('Express', getBaseUrl(), kind));
    });
  }

  return app;
}
