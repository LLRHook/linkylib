import { Parser } from 'htmlparser2';
import { byteLength } from '../text.ts';

export interface MetaTag {
  /** `name` when present, else `property`, in lower case. */
  key: string;
  content: string;
  inHead: boolean;
  /** Bytes of HTML up to the end of this tag. */
  endByte: number;
}

export interface PageTags {
  metas: MetaTag[];
  /** Text of the inline Discord card, exactly as written. */
  card?: string;
  /** Address of a linked Discord card, as written. */
  cardLink?: string;
  hasOembed: boolean;
  /** Target of a redirect by `<meta http-equiv="refresh">`. */
  refresh?: string;
}

const HEAD_TAGS = new Set([
  'html',
  'head',
  'title',
  'meta',
  'link',
  'script',
  'style',
  'base',
  'noscript',
  'template',
]);
const CARD_TYPES = new Set(['application/json', 'application/vnd.discord.component-embed+json']);

/** Reads preview tags the way a chat app does: from the HTML as sent, without running JavaScript. */
export function readTags(html: string): PageTags {
  const page: PageTags = { metas: [], hasOembed: false };
  let inHead = true;
  let card: string | undefined;
  let countedTo = 0;
  let bytes = 0;
  const bytesUpTo = (index: number): number => {
    bytes += byteLength(html.slice(countedTo, index));
    countedTo = index;
    return bytes;
  };

  const parser = new Parser({
    onopentag(name, attributes) {
      if (!HEAD_TAGS.has(name)) inHead = false;
      const type = attributes.type?.trim().toLowerCase() ?? '';
      if (name === 'meta') {
        const key = (attributes.name || attributes.property)?.trim().toLowerCase();
        if (key) {
          const endByte = bytesUpTo(parser.endIndex + 1);
          page.metas.push({ key, content: attributes.content?.trim() ?? '', inHead, endByte });
        }
        const target = /url\s*=\s*['"]?([^'"]+)/i.exec(attributes.content ?? '')?.[1];
        if (attributes['http-equiv']?.toLowerCase() === 'refresh' && target) page.refresh ??= target.trim();
      } else if (name === 'link') {
        const rel = attributes.rel?.toLowerCase().split(/\s+/) ?? [];
        if (rel.includes('discord:component-embed') && attributes.href)
          page.cardLink ??= attributes.href.trim();
        if (type === 'application/json+oembed') page.hasOembed = true;
      } else if (
        name === 'script' &&
        attributes.id === 'discord:component-embed' &&
        CARD_TYPES.has(type) &&
        page.card === undefined
      ) {
        card = '';
      }
    },
    ontext(text) {
      if (card !== undefined) card += text;
    },
    onclosetag(name) {
      if (name === 'head') inHead = false;
      if (name === 'script' && card !== undefined) {
        page.card = card;
        card = undefined;
      }
    },
  });
  parser.end(html);
  return page;
}

/** First tag with this key that has a value. */
export const firstMeta = (page: PageTags, key: string): MetaTag | undefined =>
  page.metas.find((meta) => meta.key === key && meta.content);

const IMAGE_KEYS = new Set(['og:image', 'og:image:url', 'og:image:secure_url', 'twitter:image']);

/** Addresses of the preview pictures as written, without repeats. */
export const pictureAddresses = (page: PageTags): string[] => [
  ...new Set(
    page.metas.filter((meta) => IMAGE_KEYS.has(meta.key) && meta.content).map((meta) => meta.content),
  ),
];
