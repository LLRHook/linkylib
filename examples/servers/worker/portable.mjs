import { preview } from 'linkylib';
import { examples } from '../../../demo/pages.ts';
import { FULL, GENERIC, SITE, SOLO, VIEWER } from '../../../test/samples.ts';

export default {
  fetch() {
    const entries = [
      ['match-solo.html', preview(SOLO, SITE).html],
      ['match-full.html', preview(FULL).html],
      ['generic.html', preview(GENERIC, VIEWER).html],
      ...examples('https://park.example/').map((input) => [`page-${input.kind}.html`, preview(input).html]),
    ];

    return Response.json({
      runtime: globalThis.navigator?.userAgent ?? 'unknown',
      hasWebSocketPair: typeof globalThis.WebSocketPair === 'function',
      fixtures: Object.fromEntries(entries),
    });
  },
};
