import { cardLinkAllowed, resolveAddress } from '../check/evaluate.ts';
import { pictureAddresses, readTags } from '../check/html.ts';
import { measure } from '../check/picture.ts';
import type { PageFacts, PictureFacts } from '../check/types.ts';
import { RULES } from '../rules.ts';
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

async function get(address: string, accept: string, signal: AbortSignal): Promise<Answer> {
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

async function readPicture(url: string, signal: AbortSignal): Promise<PictureFacts> {
  try {
    const { response } = await get(url, 'image/*', signal);
    if (!response.ok) {
      await response.body?.cancel();
      return { url, status: response.status };
    }
    const { data, truncated } = await read(response, MAX_FILE);
    return {
      url,
      status: response.status,
      bytes: data.length,
      ...(truncated ? { truncated } : {}),
      ...measure(data),
    };
  } catch (error) {
    if (signal.aborted) return { url, problem: 'it did not load in time' };
    return { url, problem: error instanceof TooManyRedirects ? 'it redirects too often' : reason(error) };
  }
}

async function readLinkedCard(
  url: string,
  signal: AbortSignal,
): Promise<{ text?: string; problem?: string }> {
  try {
    const { response } = await get(url, 'application/json', signal);
    if (!response.ok) {
      await response.body?.cancel();
      return { problem: `status ${response.status}` };
    }
    const { data } = await read(response, MAX_PAGE);
    return { text: new TextDecoder().decode(data) };
  } catch (error) {
    return { problem: signal.aborted ? 'it did not load in time' : reason(error) };
  }
}

/** Loads a page, its preview pictures and its linked card within one time budget. */
export async function loadPage(requestedUrl: string, budgetMs: number = BUDGET_MS): Promise<PageFacts> {
  const signal = AbortSignal.timeout(budgetMs);
  let answer: Answer;
  let body: Awaited<ReturnType<typeof read>>;
  try {
    answer = await get(requestedUrl, 'text/html,application/xhtml+xml', signal);
    body = await read(answer.response, MAX_PAGE);
  } catch (error) {
    if (error instanceof TooManyRedirects) {
      return { requestedUrl, finalUrl: requestedUrl, tooManyRedirects: true };
    }
    if (signal.aborted) return { requestedUrl, finalUrl: requestedUrl, timedOut: true };
    throw new UnreachableError(reason(error), { cause: error });
  }

  const { response, url: finalUrl, redirects } = answer;
  const contentType = response.headers.get('content-type') ?? '';
  const html = decode(body.data, contentType);
  const facts: PageFacts = {
    requestedUrl,
    finalUrl,
    redirects,
    status: response.status,
    contentType,
    attachment: /^\s*attachment/i.test(response.headers.get('content-disposition') ?? ''),
    html,
    pageBytes: body.data.length,
    pageTruncated: body.truncated,
  };
  if (!response.ok) return facts;

  const tags = readTags(html);
  const addresses = pictureAddresses(tags)
    .map((address) => resolveAddress(address, finalUrl))
    .filter((address) => address !== undefined);
  const wantsCard = tags.card === undefined && tags.cardLink && cardLinkAllowed(tags.cardLink, finalUrl);
  const [pictures, linkedCard] = await Promise.all([
    Promise.all(
      [...new Set(addresses)].slice(0, MAX_PICTURES).map((address) => readPicture(address, signal)),
    ),
    wantsCard ? readLinkedCard(tags.cardLink as string, signal) : undefined,
  ]);
  return {
    ...facts,
    pictures: new Map(pictures.map((picture) => [picture.url, picture])),
    ...(linkedCard ? { linkedCard } : {}),
    timedOut: signal.aborted,
  };
}
