import matchJpg from '../../../demo/match.jpg';
import { KINDS, renderIndex, renderPage } from '../shared/pages.mjs';

const HTML_HEADERS = { 'content-type': 'text/html; charset=utf-8' };

export default {
  fetch(request, env) {
    const url = new URL(request.url);
    const { pathname } = url;
    const baseUrl = env?.BASE_URL || url.origin;

    if (pathname === '/') {
      return new Response(renderIndex('Cloudflare Workers'), { headers: HTML_HEADERS });
    }

    if (pathname === '/match.jpg') {
      return new Response(matchJpg, { headers: { 'content-type': 'image/jpeg' } });
    }

    for (const kind of KINDS) {
      if (pathname === `/${kind}`) {
        return Response.redirect(new URL(`/${kind}/`, url).href, 308);
      }
      if (pathname === `/${kind}/`) {
        return new Response(renderPage('Cloudflare Workers', baseUrl, kind), { headers: HTML_HEADERS });
      }
    }

    return new Response('Not found', { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8' } });
  },
};
