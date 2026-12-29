import { cleanAddress, parseAddress } from './address.ts';
import { cardTag, discordCard } from './discord/card.ts';
import { toHtml } from './head.ts';
import { Issues, worstFirst } from './issues.ts';
import { type CleanMedia, readMedia } from './media.ts';
import type { Content, Preset } from './presets/content.ts';
import { MATCH_FIELDS, matchPreset } from './presets/match.ts';
import { PAGE_PRESETS } from './presets/pages.ts';
import { LIMITS } from './rules.ts';
import { standardTags } from './tags.ts';
import { cleanText, cut, line, stripMarkdown } from './text.ts';
import type { Action, Issue, Part, PreviewInput, PreviewOutput, SiteDefaults } from './types.ts';

type Loose = Record<string, unknown>;

const GENERIC: Preset = { label: 'Open', ogType: 'website', title: '', summary: [], rows: [], footer: [] };
const PRESETS = {
  match: { fields: MATCH_FIELDS, build: matchPreset },
  generic: { fields: ['link'], build: () => GENERIC },
  ...PAGE_PRESETS,
} satisfies Record<PreviewInput['kind'], { fields: readonly string[]; build: typeof matchPreset }>;
const LABELS = {
  match: 'Match result',
  generic: 'Open',
  article: 'Article',
  product: 'Product',
  event: 'Event',
  video: 'Video',
  profile: 'Profile',
  price: 'Price',
  was: 'Was',
  inStock: 'In stock',
  preorder: 'Preorder',
  soldOut: 'Sold out',
  rating: 'Rating',
  when: 'When',
  where: 'Where',
  online: 'Online',
  postponed: 'Postponed',
  cancelled: 'Cancelled',
  duration: 'Duration',
  views: 'views',
  minutesToRead: 'min read',
  players: 'players',
  win: 'Win',
  loss: 'Loss',
  draw: 'Draw',
};
const PARTS: readonly Part[] = ['header', 'title', 'text', 'details', 'media', 'actions', 'footer'];
const COMMON_FIELDS = [
  'kind',
  'url',
  'title',
  'description',
  'descriptionFormat',
  'image',
  'images',
  'author',
  'publishedAt',
  'actions',
  'labels',
  'siteName',
  'accentColor',
  'locale',
  'card',
];

const object = (value: unknown): Loose =>
  value !== null && typeof value === 'object' && !Array.isArray(value) ? (value as Loose) : {};

function validDefault(field: string, value: unknown): boolean | undefined {
  switch (field) {
    case 'card': {
      const { parts } = object(value);
      return (
        typeof value === 'boolean' || (Array.isArray(parts) && parts.every((part) => PARTS.includes(part)))
      );
    }
    case 'canonical':
    case 'strict':
      return typeof value === 'boolean';
    case 'siteName':
      return typeof value === 'string';
    case 'image':
      return !!readMedia(value, field, new Issues());
    case 'locale':
      return typeof value === 'string' && validLocale(value);
    case 'accentColor':
      return typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);
    case 'trackingParams':
      return Array.isArray(value) && value.every((key) => typeof key === 'string');
    case 'labels':
      return (
        object(value) === value && Object.values(object(value)).every((label) => typeof label === 'string')
      );
    default:
      return undefined;
  }
}

/** Check site configuration independently of any overrides on the current page. */
function readDefaults(defaults: SiteDefaults, issues: Issues): Loose {
  const site = object(defaults);
  const clean: Loose = {};
  for (const [field, value] of Object.entries(site)) {
    const subject = `defaults.${line(field)}`;
    if (value === undefined) continue;
    const valid = validDefault(field, value);
    if (valid === undefined) {
      issues.add('info', 'field.unknown', subject, 'Unknown site default.', 'Remove it.');
      continue;
    }
    if (valid) clean[field] = value;
    else
      issues.add(
        'error',
        'defaults.invalid',
        subject,
        `Invalid site default for ${field}.`,
        'Correct the site default or remove it.',
      );
  }
  if (site.strict === true) {
    const error = issues.list.find((issue) => issue.level === 'error');
    if (error) throw new PreviewError(error);
  }
  return clean;
}

function validLocale(locale: string): boolean {
  try {
    new Intl.Locale(locale);
    return true;
  } catch {
    return false;
  }
}

function readLabels(defaults: unknown, page: unknown): Record<string, string> {
  const labels: Record<string, string> = { ...LABELS };
  for (const values of [defaults, page]) {
    for (const [key, value] of Object.entries(object(values))) {
      if (Object.hasOwn(LABELS, key) && line(value)) labels[key] = line(value);
    }
  }
  return labels;
}

function readParts(value: unknown, issues: Issues): readonly Part[] {
  const { parts } = object(value);
  if (!Array.isArray(parts)) return PARTS;
  const selected = new Set<Part>();
  for (const [i, part] of parts.entries()) {
    if (PARTS.includes(part)) selected.add(part);
    else
      issues.add(
        'warning',
        'card.part.unknown',
        `card.parts[${i}]`,
        'Unknown card part.',
        'Use a supported part name.',
      );
  }
  return [...selected];
}

function readActions(value: unknown, issues: Issues): Action[] {
  if (!Array.isArray(value)) return [];
  const actions: Action[] = [];
  if (value.length > LIMITS.buttonsPerRow) {
    issues.add(
      'warning',
      'value.dropped',
      'actions',
      'Only the first five actions are used.',
      'Send at most five.',
    );
  }
  for (const [index, item] of value.slice(0, LIMITS.buttonsPerRow).entries()) {
    const action = object(item);
    const url = parseAddress(action.url);
    const label = line(action.label);
    const field = `actions[${index}]`;
    if (!url || url.href.length > LIMITS.buttonAddress || !label) {
      issues.add(
        'warning',
        'value.dropped',
        field,
        'The button has no usable label or address.',
        'Give a label and a public URL of at most 512 characters.',
      );
      continue;
    }
    if (label.length > LIMITS.buttonLabel) {
      issues.add(
        'warning',
        'value.shortened',
        `${field}.label`,
        'The label was cut to 80 characters.',
        'Shorten the button label.',
      );
    }
    actions.push({ label: cut(label, LIMITS.buttonLabel), url: url.href });
  }
  return actions;
}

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
    .map((image, index) => readMedia(image, `images[${index}]`, issues, true))
    .filter((image) => image !== undefined)
    .filter((image) => image.url !== main?.url);
}

function readContent(
  input: Loose,
  defaults: Loose,
  kind: PreviewInput['kind'] | undefined,
  issues: Issues,
): Content | undefined {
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
  if (!kind) {
    issues.add(
      'error',
      'kind.unknown',
      'kind',
      'kind is not known, so only the standard preview is written.',
      `Use one of: ${Object.keys(PRESETS).join(', ')}.`,
    );
  }
  const labels = readLabels(defaults.labels, input.labels);
  const preset = kind ? PRESETS[kind].build(input, locale, issues, labels) : GENERIC;

  const title = preset.title || line(input.title);
  if (!title) {
    issues.add(
      'error',
      'title.missing',
      'title',
      'There is no title and none could be built, so there is no preview.',
      kind === 'match' ? 'Give a title or name every participant.' : 'Give the page a title.',
    );
    return undefined;
  }

  const siteName = line(setting('siteName'));
  const textIsMarkdown = input.descriptionFormat === 'markdown';
  const text = cleanText(input.description);
  const plain = textIsMarkdown ? cleanText(stripMarkdown(text)) || text : text;
  const image =
    readMedia(input.image, 'image', issues) ?? preset.image ?? readMedia(defaults.image, 'image', issues);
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
  const avatar =
    kind === 'profile' && preset.avatar
      ? preset.avatar
      : (readMedia(person.avatar, 'author.avatar', issues) ?? preset.avatar);
  const accentColor = readColor(setting('accentColor'), issues);
  const linked = kind !== 'generic' || input.link !== false;
  if (!linked && Array.isArray(input.actions) && input.actions.length) {
    issues.add(
      'warning',
      'value.dropped',
      'actions',
      'A link-free card cannot contain action buttons.',
      'Omit actions or allow links.',
    );
  }
  const author =
    preset.author ?? (name ? { name, handle: line(person.handle).replace(/^@+/, '') } : undefined);
  return {
    ...(linked ? { url } : {}),
    actions: linked ? readActions(input.actions, issues) : [],
    parts: readParts(setting('card'), issues),
    title,
    description: plain || preset.summary.join(' · ') || siteName || address.hostname,
    text,
    textIsMarkdown,
    label: (kind && labels[kind]) || preset.label,
    siteName,
    images: readImages(input.images, image, issues),
    rows: preset.rows,
    footer: preset.footer,
    ogType: preset.ogType,
    ...(author ? { author } : {}),
    ...(preset.file ? { file: preset.file } : {}),
    ...(preset.article ? { article: preset.article } : {}),
    ...(avatar ? { avatar } : {}),
    ...(image ? { image } : {}),
    ...(accentColor ? { accentColor } : {}),
    ...(ogLocale ? { ogLocale } : {}),
  };
}

/** Thrown only when strict mode is enabled. */
export class PreviewError extends Error {
  readonly issue: Issue;
  readonly code: string;

  constructor(issue: Issue) {
    super(issue.message);
    this.name = 'PreviewError';
    this.issue = issue;
    this.code = issue.code;
  }
}

/** Turns one description of a page into everything that chat apps read. */
export function preview(input: PreviewInput, defaults: SiteDefaults = {}): PreviewOutput {
  const issues = new Issues();
  return buildPreview(input, readDefaults(defaults, issues), issues);
}

function buildPreview(input: PreviewInput, site: Loose, issues: Issues): PreviewOutput {
  const page = object(input);
  const kind =
    typeof page.kind === 'string' && Object.hasOwn(PRESETS, page.kind)
      ? (page.kind as PreviewInput['kind'])
      : undefined;
  const fields: readonly string[] = kind ? PRESETS[kind].fields : [];
  for (const field of Object.keys(page)) {
    if (!COMMON_FIELDS.includes(field) && !fields.includes(field)) {
      issues.add(
        'info',
        'field.unknown',
        line(field),
        'This field is not known and is ignored.',
        'Remove it.',
      );
    }
  }
  const finish = (): Issue[] => {
    const sorted = worstFirst(issues.list);
    if (site.strict === true && sorted[0]?.level === 'error') throw new PreviewError(sorted[0]);
    return sorted;
  };
  const content = readContent(page, site, kind, issues);
  if (!content) return { tags: [], html: '', issues: finish() };

  const tags = standardTags(content, site.canonical !== false, issues);
  const wanted = (page.card ?? site.card) !== false && kind !== undefined;
  const built = wanted ? discordCard(content, issues) : undefined;
  if (built) tags.push(cardTag(built.card));
  return {
    tags,
    html: toHtml(tags),
    ...(built ? { card: built.card, cardBytes: built.bytes } : {}),
    issues: finish(),
  };
}

export interface Linky {
  preview(input: PreviewInput): PreviewOutput;
}

/** Sets the values that every page of a site shares. */
export function createLinky(defaults: SiteDefaults = {}): Linky {
  const config = new Issues();
  const site = readDefaults(defaults, config);
  return {
    preview(input) {
      const issues = new Issues();
      issues.list.push(...config.list);
      return buildPreview(input, site, issues);
    },
  };
}
