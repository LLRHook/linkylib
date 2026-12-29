import { parseAddress } from './address.ts';
import type { Issues } from './issues.ts';
import { LIMITS, MEDIA_TYPES } from './rules.ts';
import { line } from './text.ts';

/** A picture or video that passed the checks. */
export interface CleanMedia {
  url: string;
  type?: string;
  width?: number;
  height?: number;
  alt: string;
}

const TYPES = new Set(Object.values(MEDIA_TYPES));

const size = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value > 0;

/** MIME type from the file ending, or undefined when the address has none that is known. */
export function typeOf(pathname: string): string | undefined {
  const extension = /\.([a-z0-9]+)$/i.exec(pathname)?.[1]?.toLowerCase();
  return extension && Object.hasOwn(MEDIA_TYPES, extension) ? MEDIA_TYPES[extension] : undefined;
}

export function readMedia(
  value: unknown,
  field: string,
  issues: Issues,
  allowVideo = false,
): CleanMedia | undefined {
  if (value === undefined || value === null) return undefined;
  const media = (typeof value === 'object' ? value : {}) as Record<string, unknown>;
  const drop = (message: string, fix: string, measured?: string, limit?: string): undefined => {
    issues.add('warning', 'value.dropped', field, message, fix, {
      ...(measured ? { measured } : {}),
      ...(limit ? { limit } : {}),
    });
  };
  const url = parseAddress(media.url);
  if (!url) {
    return drop(`${field} has no usable address, so it is left out.`, 'Give the full http or https address.');
  }
  if (url.href.length > LIMITS.address) {
    return drop(
      `The address of ${field} is too long, so it is left out.`,
      'Use a shorter address for the file.',
      `${url.href.length} characters`,
      `${LIMITS.address} characters`,
    );
  }
  const inferred = typeOf(url.pathname);
  const type = line(media.type).toLowerCase() || inferred;
  if (
    (type && !TYPES.has(type)) ||
    (!allowVideo && (type?.startsWith('video/') || inferred?.startsWith('video/'))) ||
    /\.(svg|bmp|tiff?|ico|heic|pdf|html?)$/i.test(url.pathname)
  ) {
    return drop(
      `Chat apps cannot show the file type of ${field}, so it is left out.`,
      'Use a JPEG, PNG or WebP picture.',
      type ?? url.pathname.slice(url.pathname.lastIndexOf('.')),
    );
  }
  const alt = line(media.alt);
  if (!alt) {
    issues.add(
      'warning',
      'image.alt.missing',
      field,
      `${field} has no alt text.`,
      'Say in a few words what it shows.',
    );
  }
  return {
    url: url.href,
    alt,
    ...(type ? { type } : {}),
    ...(size(media.width) && size(media.height) ? { width: media.width, height: media.height } : {}),
  };
}

/** Width ÷ height, or undefined when the size is not known. */
export const ratio = (media: CleanMedia): number | undefined =>
  media.width && media.height ? media.width / media.height : undefined;
