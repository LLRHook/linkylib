import { Parser } from 'htmlparser2';
import { byteLength } from '../text.ts';

export interface MetaTag {
  /** `name` or `property`, in lower case. */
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
  /** Unsupported `type` attribute of an inline Discord card script, or `""` when missing. */
  cardType?: string;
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
  let templates = 0;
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
      if (name === 'template') templates++;
      if (templates) return;
      if (!HEAD_TAGS.has(name)) inHead = false;
      const type = attributes.type?.trim().toLowerCase() ?? '';
      if (name === 'meta') {
        const keys = [attributes.name, attributes.property]
          .map((value) => value?.trim().toLowerCase())
          .filter((value): value is string => Boolean(value));
        if (keys.length) {
          const endByte = bytesUpTo(parser.endIndex + 1);
          const content = attributes.content?.trim() ?? '';
          for (const key of new Set(keys)) {
            page.metas.push({ key, content, inHead, endByte });
          }
        }
        const target = /url\s*=\s*['"]?([^'"]+)/i.exec(attributes.content ?? '')?.[1];
        if (attributes['http-equiv']?.trim().toLowerCase() === 'refresh' && target)
          page.refresh ??= target.trim();
      } else if (name === 'link') {
        const rel = attributes.rel?.toLowerCase().split(/\s+/) ?? [];
        if (rel.includes('discord:component-embed')) {
          page.cardLink ??= attributes.href?.trim() ?? '';
        }
        if (type === 'application/json+oembed') page.hasOembed = true;
      } else if (
        name === 'script' &&
        attributes.id === 'discord:component-embed' &&
        page.card === undefined &&
        page.cardType === undefined
      ) {
        if (CARD_TYPES.has(type)) card = '';
        else page.cardType = type;
      }
    },
    ontext(text) {
      if (card !== undefined) card += text;
    },
    onclosetag(name) {
      if (name === 'template') templates--;
      if (templates) return;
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

const IMAGE_KEYS = new Set([
  'og:image',
  'og:image:url',
  'og:image:secure_url',
  'twitter:image',
  'twitter:image:src',
]);

/** Addresses of the preview pictures as written, without repeats. */
export const pictureAddresses = (page: PageTags): string[] => [
  ...new Set(
    page.metas.filter((meta) => IMAGE_KEYS.has(meta.key) && meta.content).map((meta) => meta.content),
  ),
];
