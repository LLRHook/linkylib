import { cleanAddress, parseAddress } from './address.ts';
import { cardTag, discordCard } from './discord/card.ts';
import { toHtml } from './head.ts';
import { Issues, worstFirst } from './issues.ts';
import { type CleanMedia, readMedia } from './media.ts';
import type { Content, Preset } from './presets/content.ts';
import { MATCH_FIELDS, matchPreset } from './presets/match.ts';
import { LIMITS } from './rules.ts';
import { standardTags } from './tags.ts';
import { cleanText, line, stripMarkdown } from './text.ts';
import type { PreviewInput, PreviewOutput, SiteDefaults } from './types.ts';

type Loose = Record<string, unknown>;

const PRESETS: Record<string, (input: Loose, locale: string, issues: Issues) => Preset> = {
  match: matchPreset,
};
const COMMON_FIELDS = [
  'kind',
  'url',
  'title',
  'description',
  'descriptionFormat',
  'image',
  'images',
  'author',
  'siteName',
  'accentColor',
  'locale',
  'card',
];
const KNOWN_FIELDS = new Set([...COMMON_FIELDS, ...MATCH_FIELDS]);
const EMPTY: Preset = { label: 'Open', ogType: 'website', title: '', summary: [], rows: [], footer: [] };

const object = (value: unknown): Loose =>
  value !== null && typeof value === 'object' && !Array.isArray(value) ? (value as Loose) : {};

function readColor(value: unknown, issues: Issues): string | undefined {
  if (value === undefined || value === null) return undefined;
  if (typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value)) return value.toUpperCase();
  issues.add(
    'warning',
    'value.dropped',
    'accentColor',
    'accentColor is not a colour.',
    'Write it like #F59E0B.',
  );
  return undefined;
}

function readLocale(value: unknown, issues: Issues): { locale: string; ogLocale?: string } {
  if (value === undefined || value === null) return { locale: 'en-US' };
  try {
    const { baseName, language, region } = new Intl.Locale(line(value));
    return { locale: baseName, ...(region ? { ogLocale: `${language}_${region}` } : {}) };
  } catch {
    issues.add(
      'warning',
      'value.dropped',
      'locale',
      'locale is not a language code.',
      'Write it like en-US.',
    );
    return { locale: 'en-US' };
  }
}

function readImages(value: unknown, main: CleanMedia | undefined, issues: Issues): CleanMedia[] {
  const max = LIMITS.cardGallery - 1;
  const all = Array.isArray(value) ? value : [];
  if (all.length > max) {
    issues.add(
      'warning',
      'value.dropped',
      'images',
      `Only the first ${max} images are used.`,
      `Send at most ${max}.`,
      {
        measured: String(all.length),
        limit: String(max),
      },
    );
  }
  return all
    .slice(0, max)
    .map((image, index) => readMedia(image, `images[${index}]`, issues))
    .filter((image) => image !== undefined)
    .filter((image) => image.url !== main?.url);
}

function readContent(input: Loose, defaults: Loose, issues: Issues): Content | undefined {
  const address = parseAddress(input.url);
  const extra = Array.isArray(defaults.trackingParams)
    ? defaults.trackingParams.filter((name): name is string => typeof name === 'string' && name.trim() !== '')
    : [];
  const url = address && cleanAddress(address, extra);
  if (!address || !url || url.length > LIMITS.address) {
    issues.add(
      'error',
      'url.invalid',
      'url',
      'url is not an absolute http or https address of at most 2,048 characters, so there is no preview.',
      'Give the full public address of the page.',
    );
    return undefined;
  }

  const setting = (name: string): unknown => input[name] ?? defaults[name];
  const { locale, ogLocale } = readLocale(setting('locale'), issues);
  const kind = typeof input.kind === 'string' && Object.hasOwn(PRESETS, input.kind) ? input.kind : undefined;
  if (!kind) {
    issues.add(
      'error',
      'kind.unknown',
      'kind',
      'kind is not known, so only the standard preview is written.',
      `Use one of: ${Object.keys(PRESETS).join(', ')}.`,
    );
  }
  const preset = kind ? (PRESETS[kind] as (typeof PRESETS)[string])(input, locale, issues) : EMPTY;

  const title = line(input.title) || preset.title;
  if (!title) {
    issues.add(
      'error',
      'title.missing',
      'title',
      'There is no title and none could be built, so there is no preview.',
      'Give a title, or at least one participant with a name.',
    );
    return undefined;
  }

  const siteName = line(setting('siteName'));
  const textIsMarkdown = input.descriptionFormat === 'markdown';
  const text = cleanText(input.description);
  const plain = textIsMarkdown ? cleanText(stripMarkdown(text)) || text : text;
  const image = readMedia(input.image, 'image', issues) ?? readMedia(defaults.image, 'image', issues);
  if (!image) {
    issues.add(
      'warning',
      'image.missing',
      'image',
      'The preview has no picture.',
      'Add an image of 1200 × 630 pixels under 600 KB.',
    );
  }
  const person = object(input.author);
  const name = line(person.name);
  const avatar = readMedia(person.avatar, 'author.avatar', issues) ?? preset.avatar;
  const accentColor = readColor(setting('accentColor'), issues);
  return {
    url,
    title,
    description: plain || preset.summary.join(' · ') || siteName || address.hostname,
    text,
    textIsMarkdown,
    label: preset.label,
    siteName,
    images: readImages(input.images, image, issues),
    rows: preset.rows,
    footer: preset.footer,
    ogType: preset.ogType,
    ...(name ? { author: { name, handle: line(person.handle).replace(/^@+/, '') } } : {}),
    ...(avatar ? { avatar } : {}),
    ...(image ? { image } : {}),
    ...(accentColor ? { accentColor } : {}),
    ...(ogLocale ? { ogLocale } : {}),
  };
}

/** Turns one description of a page into everything that chat apps read. Never throws on bad content. */
export function preview(input: PreviewInput, defaults: SiteDefaults = {}): PreviewOutput {
  const issues = new Issues();
  const page = object(input);
  const site = object(defaults);
  for (const field of Object.keys(page)) {
    if (!KNOWN_FIELDS.has(field)) {
      issues.add(
        'info',
        'field.unknown',
        line(field),
        'This field is not known and is ignored.',
        'Remove it.',
      );
    }
  }
  const content = readContent(page, site, issues);
  if (!content) return { tags: [], html: '', issues: worstFirst(issues.list) };

  const tags = standardTags(content, site.canonical !== false, issues);
  const wanted = (page.card ?? site.card) !== false && Object.hasOwn(PRESETS, String(page.kind));
  const built = wanted ? discordCard(content, issues) : undefined;
  if (built) tags.push(cardTag(built.card));
  return {
    tags,
    html: toHtml(tags),
    ...(built ? { card: built.card, cardBytes: built.bytes } : {}),
    issues: worstFirst(issues.list),
  };
}

export interface Linky {
  preview(input: PreviewInput): PreviewOutput;
}

/** Sets the values that every page of a site shares. */
export function createLinky(defaults: SiteDefaults = {}): Linky {
  return { preview: (input) => preview(input, defaults) };
}
