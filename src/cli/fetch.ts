import { cardLinkAllowed, isHtmlContentType, resolveAddress } from '../check/evaluate.ts';
import { pictureAddresses, readTags } from '../check/html.ts';
import { isNonImageContentType, measure, mediaType } from '../check/picture.ts';
import type { LinkedCardFacts, PageFacts, PictureFacts } from '../check/types.ts';
import { type CardMedia, validateCard } from '../discord/validate.ts';
import { RULES } from '../rules.ts';
import { byteLength } from '../text.ts';
import { VERSION } from '../version.ts';

const MAX_PAGE = 5_000_000;
const MAX_FILE = 10_000_000;
const MAX_PICTURES = 20;
const BUDGET_MS = RULES.discordTime.limit as number;
const MAX_REDIRECTS = RULES.discordRedirects.limit as number;

/** The page could not be asked at all, so there is nothing to report on. */
export class UnreachableError extends Error {}

interface Answer {
  response: Response;
  url: string;
  redirects: number;
}

class TooManyRedirects extends Error {}

class DisallowedRedirect extends Error {
  readonly target: string;
  constructor(target: string) {
    super('redirected off this site');
    this.target = target;
  }
}

async function get(
  address: string,
  accept: string,
  signal: AbortSignal,
  allowRedirect?: (next: string) => boolean,
): Promise<Answer> {
  let url = address;
  for (let redirects = 0; ; redirects += 1) {
    const response = await fetch(url, {
      redirect: 'manual',
      signal,
      headers: { 'user-agent': `linkylib-check/${VERSION}`, accept },
    });
    const location = response.headers.get('location');
    if (response.status < 300 || response.status > 399 || !location) return { response, url, redirects };
    await response.body?.cancel();
    const next = resolveAddress(location, url);
    if (!next) return { response, url, redirects };
    if (allowRedirect && !allowRedirect(next)) throw new DisallowedRedirect(next);
    if (redirects === MAX_REDIRECTS) throw new TooManyRedirects();
    url = next;
  }
}

/** Reads at most `max` bytes, then hangs up. */
async function read(response: Response, max: number): Promise<{ data: Uint8Array; truncated: boolean }> {
  const chunks: Uint8Array[] = [];
  let size = 0;
  let truncated = false;
  const reader = response.body?.getReader();
  while (reader) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value.subarray(0, max - size));
    size += value.length;
    if (size > max) {
      truncated = true;
      await reader.cancel();
      break;
    }
  }
  const data = new Uint8Array(Math.min(size, max));
  let offset = 0;
  for (const chunk of chunks) {
    data.set(chunk, offset);
    offset += chunk.length;
  }
  return { data, truncated };
}

function decode(data: Uint8Array, contentType: string): string {
  const charset = /charset\s*=\s*"?([\w-]+)/i.exec(contentType)?.[1] ?? 'utf-8';
  try {
    return new TextDecoder(charset).decode(data);
  } catch {
    return new TextDecoder().decode(data);
  }
}

const reason = (error: unknown): string => {
  const cause = error instanceof Error && error.cause instanceof Error ? error.cause : error;
  const code = (cause as { code?: unknown })?.code;
  return typeof code === 'string' ? code : cause instanceof Error ? cause.message : String(cause);
};

async function readPicture(url: string, signal: AbortSignal, gallery: boolean): Promise<PictureFacts> {
  try {
    const { response } = await get(url, gallery ? 'image/*,video/*' : 'image/*', signal);
    const contentType = response.headers.get('content-type') ?? '';
    if (response.ok && gallery && mediaType(contentType).startsWith('video/')) {
      // Check availability without downloading a movie. No playback or codec claims.
      const { data, truncated } = await read(response, 1);
      return { url, status: response.status, contentType, bytes: data.length, truncated };
    }
    if (!response.ok || isNonImageContentType(contentType)) {
      await response.body?.cancel();
      return { url, status: response.status, contentType };
    }
    const { data, truncated } = await read(response, MAX_FILE);
    return {
      url,
      status: response.status,
      contentType,
      bytes: data.length,
      ...(truncated ? { truncated } : {}),
      ...measure(data),
    };
  } catch (error) {
    if (signal.aborted) return { url, timedOut: true, problem: 'it did not load in time' };
    if (error instanceof TooManyRedirects) {
      return { url, tooManyRedirects: true, problem: 'it redirects too often' };
    }
    return { url, unreachable: true, problem: reason(error) };
  }
}

async function readLinkedCard(
  url: string,
  pageFinalUrl: string,
  signal: AbortSignal,
): Promise<LinkedCardFacts> {
  try {
    const { response, url: finalUrl } = await get(url, 'application/json', signal, (next) =>
      cardLinkAllowed(next, pageFinalUrl),
    );
    if (!response.ok) {
      await response.body?.cancel();
      return { status: response.status, finalUrl };
    }
    const { data } = await read(response, MAX_PAGE);
    return { status: response.status, finalUrl, text: new TextDecoder().decode(data) };
  } catch (error) {
    if (error instanceof DisallowedRedirect) {
      return { finalUrl: error.target, problem: 'redirected off this site' };
    }
    if (signal.aborted) return { timedOut: true, problem: 'it did not load in time' };
    if (error instanceof TooManyRedirects) {
      return { tooManyRedirects: true, problem: 'it redirects too often' };
    }
    return { unreachable: true, problem: reason(error) };
  }
}

/** Loads a page, its preview pictures and its linked card within one time budget. */
export async function loadPage(requestedUrl: string, budgetMs: number = BUDGET_MS): Promise<PageFacts> {
  const signal = AbortSignal.timeout(budgetMs);
  let answer: Answer;
  let body: Awaited<ReturnType<typeof read>>;
  let contentType = '';
  let attachment = false;
  try {
    answer = await get(requestedUrl, 'text/html,application/xhtml+xml', signal);
    contentType = answer.response.headers.get('content-type') ?? '';
    attachment = /^\s*attachment/i.test(answer.response.headers.get('content-disposition') ?? '');
    if (!answer.response.ok || !isHtmlContentType(contentType) || attachment) {
      await answer.response.body?.cancel();
      return {
        requestedUrl,
        finalUrl: answer.url,
        redirects: answer.redirects,
        status: answer.response.status,
        contentType,
        attachment,
      };
    }
    body = await read(answer.response, MAX_PAGE);
  } catch (error) {
    if (error instanceof TooManyRedirects) {
      return { requestedUrl, finalUrl: requestedUrl, tooManyRedirects: true };
    }
    if (signal.aborted) return { requestedUrl, finalUrl: requestedUrl, timedOut: true };
    throw new UnreachableError(reason(error), { cause: error });
  }

  const { response, url: finalUrl, redirects } = answer;
  const html = decode(body.data, contentType);
  const facts: PageFacts = {
    requestedUrl,
    finalUrl,
    redirects,
    status: response.status,
    contentType,
    attachment,
    html,
    pageBytes: body.data.length,
    pageTruncated: body.truncated,
  };

  const tags = readTags(html);
  const addresses = pictureAddresses(tags)
    .map((address) => resolveAddress(address, finalUrl))
    .filter((address) => address !== undefined);
  const requests = new Map<string, Promise<PictureFacts>>();
  const load = (url: string, gallery = false) => {
    if (requests.size < MAX_PICTURES && !requests.has(url))
      requests.set(url, readPicture(url, signal, gallery));
  };
  for (const address of addresses) load(address);
  const linkedCard =
    tags.card === undefined &&
    tags.cardType === undefined &&
    tags.cardLink &&
    cardLinkAllowed(tags.cardLink, finalUrl)
      ? await readLinkedCard(tags.cardLink, finalUrl, signal)
      : undefined;
  const json = tags.card ?? linkedCard?.text;
  if (json && byteLength(json) <= (RULES.cardBytes.limit as number)) {
    const urls: CardMedia = new Map();
    try {
      validateCard(JSON.parse(json), urls);
    } catch {
      // The evaluator reports malformed JSON. Never fetch URLs from an invalid card.
    }
    for (const [url, role] of urls) load(url, role === 'gallery');
  }
  const pictures = await Promise.all(requests.values());
  return {
    ...facts,
    pictures: new Map(pictures.map((picture) => [picture.url, picture])),
    ...(linkedCard ? { linkedCard } : {}),
    timedOut: signal.aborted,
  };
}
