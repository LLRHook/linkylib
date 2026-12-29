import type { Issues } from '../issues.ts';
import { type CleanMedia, readMedia } from '../media.ts';
import { line } from '../text.ts';
import type { Preset, Row } from './content.ts';
import { readDay } from './match.ts';

type Loose = Record<string, unknown>;
type Labels = Record<string, string>;

export interface PagePreset {
  /** Names of the input fields that only this kind has. */
  fields: readonly string[];
  build(input: Loose, locale: string, issues: Issues, labels: Labels): Preset;
}

const COUNTS = 4;

const missing = (value: unknown): value is undefined | null => value === undefined || value === null;
const object = (value: unknown): Loose =>
  value !== null && typeof value === 'object' && !Array.isArray(value) ? (value as Loose) : {};
const filled = (values: (string | undefined)[]): string[] =>
  values.filter((value) => value !== undefined && value !== '') as string[];
const word = (labels: Labels, key: string): string => labels[key] ?? key;
const authorName = (input: Loose): string => line(object(input.author).name);

function drop(field: string, problem: string, fix: string, issues: Issues): undefined {
  issues.add('warning', 'value.dropped', field, `${field} ${problem}, so it is left out.`, fix);
}

/** A whole number of at least `min`. */
function whole(value: unknown, field: string, min: number, issues: Issues): number | undefined {
  if (missing(value)) return undefined;
  if (typeof value === 'number' && Number.isSafeInteger(value) && value >= min) return value;
  return drop(field, 'is not a usable whole number', `Give a whole number of at least ${min}.`, issues);
}

function choice(value: unknown, allowed: readonly string[], field: string, issues: Issues): string {
  if (missing(value)) return '';
  if (typeof value === 'string' && allowed.includes(value)) return value;
  drop(field, 'is not a known value', `Use one of: ${allowed.join(', ')}.`, issues);
  return '';
}

/** The amount stays text all the way, so no digit is lost or rounded. */
function money(value: unknown, field: string, locale: string, issues: Issues): string {
  if (missing(value)) return '';
  const { amount, currency } = object(value);
  const digits = typeof amount === 'string' ? /^\d{1,20}(?:\.(\d{1,20}))?$/.exec(amount.trim()) : null;
  if (typeof amount !== 'string' || !digits || typeof currency !== 'string' || !/^[A-Z]{3}$/.test(currency)) {
    drop(
      field,
      'is not a price that can be read',
      'Write it like { amount: "49.90", currency: "EUR" }.',
      issues,
    );
    return '';
  }
  const style = { style: 'currency', currency } as const;
  const usual = new Intl.NumberFormat(locale, style).resolvedOptions().maximumFractionDigits ?? 2;
  const given = (digits[1] ?? '').replace(/0+$/, '').length;
  return new Intl.NumberFormat(locale, { ...style, maximumFractionDigits: Math.max(usual, given) }).format(
    amount.trim() as `${number}`,
  );
}

function readRating(value: unknown, locale: string, issues: Issues): string {
  if (missing(value)) return '';
  const { value: score, max, count } = object(value);
  const usable = (part: unknown): part is number => typeof part === 'number' && Number.isFinite(part);
  if (!usable(score) || !usable(max) || max <= 0 || score < 0 || score > max) {
    drop(
      'rating',
      'is not a rating that can be read',
      'Write it like { value: 4.6, max: 5, count: 212 }.',
      issues,
    );
    return '';
  }
  const number = new Intl.NumberFormat(locale);
  const votes = whole(count, 'rating.count', 0, issues);
  return `${number.format(score)}/${number.format(max)}${votes === undefined ? '' : ` (${number.format(votes)})`}`;
}

/** Date and time in the zone of the event, with the zone name. */
function readWhen(input: Loose, locale: string, issues: Issues): string {
  if (missing(input.startsAt)) {
    drop('startsAt', 'is missing', 'Give the start like 2026-12-20T18:00:00-05:00.', issues);
  }
  const startDay = readDay(input.startsAt, 'startsAt', locale, issues);
  const endDay = readDay(input.endsAt, 'endsAt', locale, issues);
  let format: Intl.DateTimeFormat | undefined;
  try {
    // Offsets such as +01:00 are not zone names, and without a zone the server's own would be used.
    if (typeof input.timeZone === 'string' && /^[a-z]/i.test(input.timeZone)) {
      format = new Intl.DateTimeFormat(locale, {
        timeZone: input.timeZone,
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
        timeZoneName: 'short',
      });
    }
  } catch {
    // Reported below.
  }
  if (!format) drop('timeZone', 'is not a known time zone', 'Use an IANA name like Europe/Dublin.', issues);
  if (!startDay || !format) return startDay;
  const start = Date.parse(line(input.startsAt));
  const end = endDay ? Date.parse(line(input.endsAt)) : start;
  if (end < start) drop('endsAt', 'is before startsAt', 'Give an end after the start.', issues);
  // `line` evens out the special spaces, which differ between Node versions.
  return line(end > start ? format.formatRange(start, end) : format.format(start));
}

function readVideo(value: unknown, issues: Issues): CleanMedia | undefined {
  const file = readMedia(value, 'file', issues, true);
  if (!file || file.type?.startsWith('video/')) return file;
  return drop('file', 'is not a direct video file', 'Use an mp4, webm or mov file, or set its type.', issues);
}

function clock(seconds: number): string {
  const two = (value: number): string => String(value).padStart(2, '0');
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor(seconds / 60) % 60;
  return `${hours ? `${hours}:${two(minutes)}` : minutes}:${two(seconds % 60)}`;
}

function readCounts(value: unknown, issues: Issues): string[] {
  if (missing(value)) return [];
  if (!Array.isArray(value)) {
    drop('counts', 'is not a list', 'Give a list of { label, value }.', issues);
    return [];
  }
  if (value.length > COUNTS) {
    issues.add(
      'warning',
      'value.dropped',
      'counts',
      `Only the first ${COUNTS} counts are used.`,
      `Send at most ${COUNTS}.`,
      { measured: String(value.length), limit: String(COUNTS) },
    );
  }
  return value.slice(0, COUNTS).flatMap((item, index) => {
    const count = object(item);
    const label = line(count.label);
    const amount = line(count.value);
    if (label && amount) return [`${label} ${amount}`];
    drop(`counts[${index}]`, 'has no label or no value', 'Give both.', issues);
    return [];
  });
}

const article: PagePreset = {
  fields: ['section', 'readingMinutes', 'updatedAt'],
  build(input, locale, issues, labels) {
    const author = authorName(input);
    const section = line(input.section);
    const published = readDay(input.publishedAt, 'publishedAt', locale, issues);
    const updated = readDay(input.updatedAt, 'updatedAt', locale, issues);
    const minutes = whole(input.readingMinutes, 'readingMinutes', 1, issues);
    const reading =
      minutes && `${new Intl.NumberFormat(locale).format(minutes)} ${word(labels, 'minutesToRead')}`;
    return {
      label: word(labels, 'article'),
      ogType: 'article',
      title: '',
      summary: filled([author, published]),
      rows: [],
      footer: filled([section, reading || '', published]),
      article: {
        ...(published ? { published_time: line(input.publishedAt) } : {}),
        ...(updated ? { modified_time: line(input.updatedAt) } : {}),
        ...(author ? { author } : {}),
        ...(section ? { section } : {}),
      },
    };
  },
};

const product: PagePreset = {
  fields: ['price', 'previousPrice', 'availability', 'rating', 'brand'],
  build(input, locale, issues, labels) {
    const price = money(input.price, 'price', locale, issues);
    const previous = money(input.previousPrice, 'previousPrice', locale, issues);
    const state = choice(input.availability, ['inStock', 'preorder', 'soldOut'], 'availability', issues);
    const availability = state && word(labels, state);
    const rating = readRating(input.rating, locale, issues);
    const rows: Row[] = [];
    if (price) rows.push({ label: word(labels, 'price'), value: price });
    if (price && previous) rows.push({ label: word(labels, 'was'), value: previous });
    if (availability) rows.push({ label: availability, value: '' });
    return {
      label: word(labels, 'product'),
      ogType: 'website',
      title: '',
      summary: filled([price, availability]),
      rows,
      footer: filled([line(input.brand), rating && `${word(labels, 'rating')} ${rating}`]),
    };
  },
};

const event: PagePreset = {
  fields: ['startsAt', 'endsAt', 'timeZone', 'venue', 'online', 'status', 'price'],
  build(input, locale, issues, labels) {
    const when = readWhen(input, locale, issues);
    const where = filled([line(input.venue), input.online === true ? word(labels, 'online') : '']).join(
      ' · ',
    );
    const status = choice(input.status, ['scheduled', 'postponed', 'cancelled'], 'status', issues);
    const price = money(input.price, 'price', locale, issues);
    const title = line(input.title);
    const rows: Row[] = [];
    if (when) rows.push({ label: word(labels, 'when'), value: when });
    if (where) rows.push({ label: word(labels, 'where'), value: where });
    if (price) rows.push({ label: word(labels, 'price'), value: price });
    return {
      label: word(labels, 'event'),
      ogType: 'website',
      title: title && status && status !== 'scheduled' ? `${word(labels, status)}: ${title}` : '',
      summary: filled([when, where]),
      rows,
      footer: filled([authorName(input)]),
    };
  },
};

const video: PagePreset = {
  fields: ['file', 'durationSeconds', 'views'],
  build(input, locale, issues, labels) {
    const file = readVideo(input.file, issues);
    const seconds = whole(input.durationSeconds, 'durationSeconds', 1, issues);
    const duration = seconds === undefined ? '' : clock(seconds);
    const views = whole(input.views, 'views', 0, issues);
    return {
      label: word(labels, 'video'),
      ogType: 'video.other',
      title: '',
      summary: filled([authorName(input), duration]),
      rows: duration ? [{ label: word(labels, 'duration'), value: duration }] : [],
      footer: filled([
        views === undefined ? '' : `${new Intl.NumberFormat(locale).format(views)} ${word(labels, 'views')}`,
        readDay(input.publishedAt, 'publishedAt', locale, issues),
      ]),
      ...(file ? { file } : {}),
    };
  },
};

const profile: PagePreset = {
  fields: ['handle', 'avatar', 'counts'],
  build(input, _locale, issues, labels) {
    const name = line(input.title);
    const handle = line(input.handle).replace(/^@+/, '');
    const avatar = readMedia(input.avatar, 'avatar', issues);
    const counts = readCounts(input.counts, issues);
    return {
      label: word(labels, 'profile'),
      ogType: 'profile',
      title: '',
      summary: filled([handle && `@${handle}`, counts[0]]),
      rows: [],
      footer: counts,
      ...(name ? { author: { name, handle } } : {}),
      ...(avatar ? { avatar, image: avatar } : {}),
    };
  },
};

export const PAGE_PRESETS = { article, product, event, video, profile };
