import { parseAddress } from '../address.ts';
import { byteLength } from '../text.ts';
import { evaluate } from './evaluate.ts';
import type { CheckReport } from './types.ts';

export type { CheckReport, PlatformResult, PlatformState } from './types.ts';

/** Check server-rendered HTML without fetching the page, images or a linked card. */
export function checkHtml(html: string, options: { url: string }): CheckReport {
  const url = parseAddress(options.url);
  if (!url) throw new TypeError('Give an absolute HTTP or HTTPS page URL without credentials.');
  return evaluate(
    { requestedUrl: url.href, finalUrl: url.href, html, pageBytes: byteLength(html) },
    new Date(),
  );
}
