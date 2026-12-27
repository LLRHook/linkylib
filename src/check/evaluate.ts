import { type CardProblem, validateCard } from '../discord/validate.ts';
import { worstFirst } from '../issues.ts';
import { type PlatformRule, RULES } from '../rules.ts';
import { byteLength } from '../text.ts';
import type { Issue, Platform } from '../types.ts';
import { VERSION } from '../version.ts';
import { firstMeta, type PageTags, pictureAddresses, readTags } from './html.ts';
import type { CheckReport, PageFacts, PictureFacts, PlatformResult } from './types.ts';

const PLATFORMS: readonly Platform[] = [
  'discord',
  'whatsapp',
  'imessage',
  'slack',
  'facebook',
  'linkedin',
  'x',
  'telegram',
];

/** Bytes in the unit a person would use. Rounds away from the limit so that both never look equal. */
export function readableBytes(bytes: number, limit?: number): string {
  const [unit, name] = bytes >= 1_000_000 ? [1_000_000, 'MB'] : bytes >= 1_000 ? [1_000, 'KB'] : [1, 'bytes'];
  const tenths = (bytes / unit) * 10;
  const over = limit !== undefined && bytes > limit;
  const rounded = (over ? Math.ceil(tenths) : Math.round(tenths)) / 10;
  return `${rounded} ${name}`;
}

const kilobytes = (rule: PlatformRule): string => readableBytes(rule.limit as number);

interface Finding {
  subject?: string;
  measured?: string;
  limit?: string;
  message: string;
  fix: string;
}

/** Collects what each rule said. A rule that could not run keeps its app from being called `ok`. */
class Results {
  readonly findings: Issue[] = [];
  private readonly skipped = new Map<Platform, string>();

  add(rule: PlatformRule, finding: Finding): void {
    this.findings.push({
      code: rule.id,
      level: rule.level,
      ...(rule.platform ? { platform: rule.platform } : {}),
      ...finding,
      source: rule.source,
    });
  }

  skip(platforms: readonly Platform[], reason: string): void {
    for (const platform of platforms) if (!this.skipped.has(platform)) this.skipped.set(platform, reason);
  }

  platforms(): Record<Platform, PlatformResult> {
    const withRules = new Set(Object.values(RULES).map((rule: PlatformRule) => rule.platform));
    const result = (platform: Platform): PlatformResult => {
      if (!withRules.has(platform)) return { state: 'notChecked', reason: 'no published rules' };
      const levels = this.findings
        .filter((finding) => !finding.platform || finding.platform === platform)
        .map((finding) => finding.level);
      if (levels.includes('error')) return { state: 'error' };
      const reason = this.skipped.get(platform);
      if (reason) return { state: 'notChecked', reason };
      return { state: levels.includes('warning') ? 'warning' : 'ok' };
    };
    return Object.fromEntries(PLATFORMS.map((name) => [name, result(name)])) as Record<
      Platform,
      PlatformResult
    >;
  }
}

/** Absolute form of an address found in the page, or undefined when it cannot be used. */
export function resolveAddress(address: string, base: string): string | undefined {
  if (!URL.canParse(address, base)) return undefined;
  const url = new URL(address, base);
  return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : undefined;
}

/** Discord reads a linked card only from the same host, a subdomain or a parent domain. */
export function cardLinkAllowed(link: string, page: string): boolean {
  if (!/^https?:\/\//i.test(link) || !URL.canParse(link)) return false;
  const card = new URL(link).hostname;
  const site = new URL(page).hostname;
  return card === site || card.endsWith(`.${site}`) || (card.includes('.') && site.endsWith(`.${card}`));
}

/** Rules about how the page was answered. Returns false when there is no page to look at. */
function checkAnswer(facts: PageFacts, results: Results): boolean {
  const stop = (reason: string): false => {
    results.skip(PLATFORMS, reason);
    return false;
  };
  const { status, redirects } = facts;
  if (facts.tooManyRedirects) {
    const limit = RULES.discordRedirects.limit as number;
    results.add(RULES.discordRedirects, {
      subject: facts.requestedUrl,
      measured: `more than ${limit} redirects`,
      limit: String(limit),
      message: 'The page redirects too often.',
      fix: 'Link to the final address, or redirect to it once.',
    });
    return stop('the page was not reached');
  }
  if (facts.timedOut) {
    results.add(RULES.discordTime, {
      subject: facts.finalUrl,
      measured: 'more than 10 s',
      limit: '10 s for the page and its pictures',
      message: 'The page and its pictures take too long.',
      fix: 'Send the page faster, or make the pictures smaller.',
    });
    if (facts.html === undefined) return stop('the page did not answer in time');
  }
  if (status !== undefined && (status < 200 || status > 299)) {
    results.add(RULES.discordStatus, {
      subject: facts.finalUrl,
      measured: `status ${status}`,
      limit: 'status 200 to 299',
      message: `The page answers with status ${status}, so apps have nothing to preview.`,
      fix: 'Make the page public and answer with status 200.',
    });
    return stop(`the page answered with status ${status}`);
  }
  const type = facts.contentType?.split(';')[0]?.trim().toLowerCase();
  if (
    type !== undefined &&
    ((type !== 'text/html' && type !== 'application/xhtml+xml') || facts.attachment)
  ) {
    results.add(RULES.discordType, {
      subject: facts.finalUrl,
      measured: facts.attachment ? `${type}, sent as a download` : type || 'no type',
      limit: 'text/html, not a download',
      message: 'The answer is not a web page.',
      fix: 'Send the page with the header Content-Type: text/html.',
    });
    return stop('the answer is not a web page');
  }
  if (redirects === undefined) results.skip(['discord'], 'status, redirects and time are not known');
  return facts.html !== undefined || stop('the page could not be read');
}

function checkTags(facts: PageFacts, page: PageTags, results: Results): void {
  const title = firstMeta(page, 'og:title');
  const siteName = firstMeta(page, 'og:site_name')?.content;
  const description = firstMeta(page, 'og:description');
  if (!title) {
    results.add(RULES.pageTags, {
      subject: 'og:title',
      message: page.metas.some((meta) => /^(?:og|twitter):/.test(meta.key))
        ? 'The HTML that the server sends has no og:title.'
        : 'The HTML that the server sends has no preview tags. Tags added in the browser with JavaScript are not seen by chat apps.',
      fix: 'Write the tags on the server or while the site is built.',
    });
  }

  const missing = ['og:title', 'og:description', 'og:url'].filter(
    (key) => !page.metas.some((meta) => meta.key === key && meta.content && meta.inHead),
  );
  if (title && missing.length) {
    results.add(RULES.whatsappRequired, {
      subject: missing.join(', '),
      message: `The head of the page has no ${missing.join(', ')}.`,
      fix: 'Add the missing tags inside <head>, each with a value.',
    });
  }
  const last = Math.max(
    0,
    ...['og:title', 'og:description', 'og:url', 'og:image'].map((key) => firstMeta(page, key)?.endByte ?? 0),
  );
  if (last > (RULES.whatsappPosition.limit as number)) {
    results.add(RULES.whatsappPosition, {
      subject: 'preview tags',
      measured: `${readableBytes(last, RULES.whatsappPosition.limit)} into the page`,
      limit: `first ${kilobytes(RULES.whatsappPosition)}`,
      message: 'The preview tags come too late in the page.',
      fix: 'Move them to the top of <head>, before large styles and scripts.',
    });
  }

  if (title && !['og:image', 'og:image:url'].some((key) => firstMeta(page, key))) {
    results.add(RULES.linkedinRequired, {
      subject: 'og:image',
      message: 'The page has no og:image, which LinkedIn requires. Other apps show no picture.',
      fix: 'Add a picture of 1200 × 630 pixels under 600 KB.',
    });
  }
  const linkedin = missing.filter((key) => !firstMeta(page, key));
  if (title && linkedin.length) {
    results.add(RULES.linkedinRequired, {
      subject: linkedin.join(', '),
      message: `The page has no ${linkedin.join(', ')}.`,
      fix: 'Add the missing tags with a value.',
    });
  }
  if (title && siteName && title.content !== siteName) {
    const lower = title.content.toLowerCase();
    const name = siteName.toLowerCase();
    const beside = /^\s*[|·•:–—-]\s*|\s*[|·•:–—-]\s*$/;
    const repeats =
      (lower.endsWith(name) && beside.test(lower.slice(0, -name.length))) ||
      (lower.startsWith(name) && beside.test(lower.slice(name.length)));
    if (repeats) {
      results.add(RULES.imessageTitle, {
        subject: 'og:title',
        measured: title.content,
        message: 'The title repeats the site name.',
        fix: 'Leave the site name to og:site_name.',
      });
    }
  }

  const lengths: [PlatformRule, string, string | undefined, 'characters' | 'bytes', string][] = [
    [
      RULES.discordSiteName,
      'og:site_name',
      siteName,
      'characters',
      'Shorten it. Discord shows no preview at all.',
    ],
    [
      RULES.discordAlt,
      'og:image:alt',
      firstMeta(page, 'og:image:alt')?.content,
      'characters',
      'Shorten it. Discord shows no preview at all.',
    ],
    [
      RULES.discordTitle,
      'og:title',
      title?.content,
      'bytes',
      'Nothing breaks. Put the important words first.',
    ],
    [
      RULES.discordDescription,
      'og:description',
      description?.content,
      'bytes',
      'Nothing breaks. Put the important words first.',
    ],
    [
      RULES.whatsappDescription,
      'og:description',
      description?.content,
      'characters',
      'Nothing breaks. Put the important words first.',
    ],
  ];
  for (const [rule, subject, value, unit, fix] of lengths) {
    const size = value === undefined ? 0 : unit === 'bytes' ? byteLength(value) : value.length;
    const limit = rule.limit as number;
    if (size > limit) {
      results.add(rule, {
        subject,
        measured: `${size} ${unit}`,
        limit: `${limit} ${unit}`,
        message:
          rule.level === 'info' ? `${subject} is longer than what is shown.` : `${subject} is too long.`,
        fix,
      });
    }
  }
  for (const key of ['og:url', 'og:image', 'og:video']) {
    for (const { content } of page.metas.filter((meta) => meta.key === key)) {
      const limit = RULES.discordAddress.limit as number;
      if (content.length > limit) {
        results.add(RULES.discordAddress, {
          subject: key,
          measured: `${content.length} characters`,
          limit: `${limit} characters`,
          message: 'An address is too long. Discord shows no preview at all.',
          fix: 'Use a shorter address.',
        });
      }
    }
  }

  if (!page.hasOembed && !page.metas.some((meta) => /^(?:og|twitter):/.test(meta.key) && meta.content)) {
    // The general finding above already says so; Slack has nothing to add.
    results.skip(['slack'], 'the page has no preview tags');
  }
  if (page.refresh) {
    results.add(RULES.imessageMetaRefresh, {
      subject: page.refresh,
      message: 'The page sends visitors on with a <meta> refresh, which Messages does not follow.',
      fix: 'Redirect with an HTTP status such as 301 or 302.',
    });
  }
  const pageLimit = RULES.imessagePageBytes.limit as number;
  if (facts.pageBytes === undefined) results.skip(['imessage'], 'the size of the page is not known');
  else if (facts.pageBytes > pageLimit) {
    results.add(RULES.imessagePageBytes, {
      subject: facts.finalUrl,
      measured: `${facts.pageTruncated ? 'more than ' : ''}${readableBytes(facts.pageBytes, pageLimit)}`,
      limit: kilobytes(RULES.imessagePageBytes),
      message: 'The HTML of the page is too large.',
      fix: 'Move inline data, styles and pictures into their own files.',
    });
  }
}

const PICTURE_APPS: readonly Platform[] = ['whatsapp', 'imessage', 'facebook', 'linkedin'];
const SHRINK = 'Save it as JPEG or WebP, or make it smaller.';

function checkPicture(written: string, picture: PictureFacts | undefined, results: Results): void {
  if (!/^https?:\/\//i.test(written)) {
    results.add(RULES.whatsappImageAddress, {
      subject: written,
      message: 'The address of the picture is not absolute.',
      fix: 'Write the full address, starting with https://.',
    });
  }
  if (!picture) {
    results.skip(PICTURE_APPS, 'the pictures were not loaded');
    return;
  }
  const { bytes, width, height, status, truncated } = picture;
  if (status !== undefined && (status < 200 || status > 299)) {
    results.add(RULES.pageImage, {
      subject: written,
      measured: `status ${status}`,
      limit: 'status 200 to 299',
      message: 'The picture does not load.',
      fix: 'Correct the address, or make the file public.',
    });
    return;
  }
  if (bytes !== undefined) {
    const sizes: [PlatformRule, boolean][] = [
      [RULES.whatsappImageBytes, bytes >= (RULES.whatsappImageBytes.limit as number)],
      [RULES.linkedinImageBytes, bytes > (RULES.linkedinImageBytes.limit as number)],
      [RULES.facebookImageBytes, bytes > (RULES.facebookImageBytes.limit as number)],
      [RULES.imessageFilesBytes, bytes > (RULES.imessageFilesBytes.limit as number) || truncated === true],
    ];
    for (const [rule, broken] of sizes) {
      if (!broken) continue;
      results.add(rule, {
        subject: written,
        measured: `${truncated ? 'more than ' : ''}${readableBytes(bytes, rule.limit)}`,
        limit: kilobytes(rule),
        message: 'The picture file is too large.',
        fix: SHRINK,
      });
    }
  }
  if (width === undefined || height === undefined) {
    results.skip(PICTURE_APPS, `a picture could not be measured: ${picture.problem ?? 'unknown reason'}`);
    return;
  }
  const measured = `${width} × ${height} pixels`;
  const shape = (rule: PlatformRule, broken: boolean, limit: string, message: string, fix: string): void => {
    if (broken) results.add(rule, { subject: written, measured, limit, message, fix });
  };
  const larger = 'Use a picture of 1200 × 630 pixels.';
  shape(
    RULES.whatsappImageWidth,
    width < (RULES.whatsappImageWidth.limit as number),
    'at least 300 pixels wide',
    'The picture is too narrow.',
    larger,
  );
  shape(
    RULES.whatsappImageRatio,
    width / height > (RULES.whatsappImageRatio.limit as number),
    'at most 4 times as wide as high',
    'The picture is too wide for its height.',
    larger,
  );
  shape(
    RULES.imessageImageWidth,
    width < (RULES.imessageImageWidth.limit as number),
    'at least 900 pixels wide',
    'The picture is small and may be shown as an icon.',
    larger,
  );
  const side = RULES.facebookImagePixels.limit as number;
  const tooSmall = width < side || height < side;
  shape(
    RULES.facebookImagePixels,
    tooSmall,
    'at least 200 × 200 pixels',
    'The picture is too small.',
    larger,
  );
  shape(
    RULES.facebookImageShape,
    !tooSmall && (width < 1200 || height < 630),
    '1200 × 630 pixels recommended',
    'The picture is smaller than recommended.',
    larger,
  );
  shape(
    RULES.linkedinImagePixels,
    width < 1200 || height < 627,
    'at least 1200 × 627 pixels',
    'The picture is small and may become a thumbnail.',
    larger,
  );
}

function cardFinding({ path, message, measured, limit }: CardProblem): Finding {
  return {
    subject: path,
    message,
    fix: 'Correct this part of the card. Until then Discord shows the standard preview or none.',
    ...(measured ? { measured } : {}),
    ...(limit ? { limit } : {}),
  };
}

function checkCard(facts: PageFacts, page: PageTags, results: Results): void {
  let written = page.card;
  if (written === undefined && page.cardLink !== undefined) {
    if (!cardLinkAllowed(page.cardLink, facts.finalUrl)) {
      results.add(RULES.cardJson, {
        subject: page.cardLink,
        message: 'The linked card is not on this site.',
        fix: 'Use an absolute address on the same host, a subdomain or the parent domain.',
      });
      return;
    }
    written = facts.linkedCard?.text;
    if (written === undefined) {
      results.skip(['discord'], `the linked card was not read: ${facts.linkedCard?.problem ?? 'not loaded'}`);
      return;
    }
  }
  if (written === undefined) return;

  const size = byteLength(written);
  const limit = RULES.cardBytes.limit as number;
  if (size > limit) {
    results.add(RULES.cardBytes, {
      subject: 'discord:component-embed',
      measured: `${size} bytes`,
      limit: `${limit} bytes`,
      message: 'The Discord card is too large and is ignored.',
      fix: 'Shorten the texts or remove parts.',
    });
  }
  let payload: unknown;
  try {
    payload = JSON.parse(written);
  } catch {
    results.add(RULES.cardJson, {
      subject: 'discord:component-embed',
      message: 'The Discord card is not valid JSON.',
      fix: 'Write it with JSON.stringify, not by hand.',
    });
    return;
  }
  for (const problem of validateCard(payload)) results.add(problem.rule, cardFinding(problem));
}

/** Applies every rule to what is known about a page. Makes no request. */
export function evaluate(facts: PageFacts, checkedAt: Date): CheckReport {
  const results = new Results();
  const seen: CheckReport['seen'] = { card: false };
  if (checkAnswer(facts, results)) {
    const page = readTags(facts.html ?? '');
    checkTags(facts, page, results);
    checkCard(facts, page, results);
    for (const written of pictureAddresses(page)) {
      const address = resolveAddress(written, facts.finalUrl);
      checkPicture(written, address === undefined ? undefined : facts.pictures?.get(address), results);
    }
    const title = firstMeta(page, 'og:title')?.content;
    const description = firstMeta(page, 'og:description')?.content;
    const image = pictureAddresses(page)[0];
    Object.assign(seen, {
      ...(title ? { title } : {}),
      ...(description ? { description } : {}),
      ...(image ? { image } : {}),
      card: page.card !== undefined || page.cardLink !== undefined,
    });
  }
  return {
    url: facts.requestedUrl,
    finalUrl: facts.finalUrl,
    checkedAt: checkedAt.toISOString(),
    version: VERSION,
    platforms: results.platforms(),
    findings: worstFirst(results.findings),
    seen,
  };
}
