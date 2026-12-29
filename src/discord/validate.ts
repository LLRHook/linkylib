import { parseAddress } from '../address.ts';
import { type PlatformRule, RULES } from '../rules.ts';

export interface CardProblem {
  rule: PlatformRule;
  /** Where in the card, for example `component.components.2`. */
  path: string;
  message: string;
  measured?: string;
  limit?: string;
}

type Json = Record<string, unknown>;
export type CardMedia = Map<string, 'thumbnail' | 'gallery'>;

const BUTTON_KEYS = new Set(['id', 'type', 'url', 'style', 'label', 'emoji', 'disabled']);
const MENU_KEYS = new Set([...BUTTON_KEYS, 'description']);
const TYPES = new Set([1, 2, 9, 10, 11, 12, 14, 17, 24, 25, 26]);
const IN_CONTAINER = new Set([1, 9, 10, 12, 14, 24]);
const IN_COLLAPSIBLE = new Set([1, 9, 10, 12, 14]);

const isObject = (value: unknown): value is Json =>
  value !== null && typeof value === 'object' && !Array.isArray(value);
const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);
const length = (value: unknown): number => (typeof value === 'string' ? value.length : 0);

const isAddress = (value: unknown, max: number): boolean =>
  typeof value === 'string' && value.length <= max && !/\s/.test(value) && parseAddress(value) !== undefined;

/** Walks a card and collects every broken rule. */
class Walker {
  readonly picturesToCheck: CardMedia = new Map();
  readonly problems: CardProblem[] = [];
  components = 0;
  pictures = 0;

  add(rule: PlatformRule, path: string, message: string, measured?: string, limit?: string): void {
    this.problems.push({
      rule,
      path,
      message,
      ...(measured ? { measured } : {}),
      ...(limit ? { limit } : {}),
    });
  }

  walk(item: unknown, path: string, allowed: ReadonlySet<number>): void {
    this.components += 1;
    if (!isObject(item) || typeof item.type !== 'number' || !TYPES.has(item.type)) {
      this.add(RULES.cardTypes, path, 'A part has a type that link previews do not support.');
    } else if (item.type === 17 && !allowed.has(17)) {
      this.add(RULES.cardRoot, path, 'A container is inside another part.');
    } else if (!allowed.has(item.type)) {
      this.add(RULES.cardTypes, path, `Type ${item.type} is not allowed at this place.`);
    } else {
      this.part(item, item.type, path);
    }
  }

  private part(item: Json, type: number, path: string): void {
    const children = list(item.components);
    if (type === 1) {
      this.between(children.length, 5, RULES.cardButton, path, 'A button row');
      this.each(children, `${path}.components`, new Set([2, 25]));
    } else if (type === 2) {
      this.link(item, path, 5, BUTTON_KEYS);
    } else if (type === 9) {
      this.between(children.length, 3, RULES.cardSection, path, 'A section');
      this.each(children, `${path}.components`, new Set([10]));
      if (item.accessory === undefined) {
        this.add(RULES.cardSection, path, 'A section has no picture or button beside it.');
      } else {
        this.walk(item.accessory, `${path}.accessory`, new Set([2, 11]));
      }
    } else if (type === 10) {
      if (typeof item.content !== 'string' || !item.content.trim()) {
        this.add(RULES.cardTypes, path, 'A text part is empty.');
      }
    } else if (type === 11) {
      this.media(item, path, 'thumbnail');
    } else if (type === 12) {
      this.gallery(list(item.items), path);
    } else if (type === 17) {
      if (!children.length) this.add(RULES.cardRoot, path, 'The container is empty.');
      this.each(children, `${path}.components`, IN_CONTAINER);
    } else if (type === 24) {
      this.groups(list(item.items), `${path}.items`, IN_COLLAPSIBLE);
    } else if (type === 25) {
      this.groups(list(item.groups), `${path}.groups`, new Set([26]));
    } else if (type === 26) {
      this.link(item, path, 3, MENU_KEYS);
    }
  }

  private each(items: unknown[], path: string, allowed: ReadonlySet<number>): void {
    for (const [index, item] of items.entries()) this.walk(item, `${path}.${index}`, allowed);
  }

  private groups(groups: unknown[], path: string, allowed: ReadonlySet<number>): void {
    for (const [index, group] of groups.entries()) {
      if (isObject(group)) this.each(list(group.components), `${path}.${index}.components`, allowed);
    }
  }

  private gallery(items: unknown[], path: string): void {
    this.pictures += items.length;
    if (!items.length) this.add(RULES.cardGallery, path, 'A gallery has no pictures.');
    for (const [index, item] of items.entries()) {
      this.media(isObject(item) ? item : {}, `${path}.items.${index}`, 'gallery');
    }
  }

  private between(count: number, max: number, rule: PlatformRule, path: string, what: string): void {
    if (count >= 1 && count <= max) return;
    this.add(rule, path, `${what} needs 1 to ${max} entries.`, String(count), String(max));
  }

  private media(item: Json, path: string, role: 'thumbnail' | 'gallery'): void {
    if (!isObject(item.media) || !isAddress(item.media.url, 2_048)) {
      this.add(
        RULES.cardMedia,
        path,
        'A picture has no usable http or https address of at most 2,048 characters.',
      );
    } else {
      const url = new URL(item.media.url as string);
      if (/\.(svg|bmp|tiff?|ico|heic|pdf|html?)$/i.test(url.pathname)) {
        this.add(RULES.cardMedia, path, 'The card uses an unsupported media format.');
      } else if (this.picturesToCheck.get(url.href) !== 'thumbnail') {
        this.picturesToCheck.set(url.href, role);
      }
    }
    if (item.description !== undefined && typeof item.description !== 'string') {
      this.add(RULES.cardMedia, path, 'An alt text must be a string.');
    }
    const alt = length(item.description);
    if (alt > 1_024) {
      this.add(RULES.cardMedia, path, 'An alt text is too long.', `${alt} characters`, '1024 characters');
    }
  }

  private link(item: Json, path: string, style: number, keys: ReadonlySet<string>): void {
    const wrong = Object.keys(item).filter((key) => !keys.has(key));
    if (item.style !== style) {
      this.add(RULES.cardButton, path, 'Only link buttons are allowed in a link preview.');
    }
    if (wrong.length) {
      this.add(RULES.cardButton, path, `A button has keys that are not allowed: ${wrong.join(', ')}.`);
    }
    if (!isAddress(item.url, 512)) {
      this.add(
        RULES.cardButton,
        path,
        'A button has no usable http or https address of at most 512 characters.',
      );
    }
    const label = length(item.label);
    if (label > 80) {
      this.add(RULES.cardButton, path, 'A button label is too long.', `${label} characters`, '80 characters');
    }
    if (!label && !(style === 5 && isObject(item.emoji))) {
      this.add(RULES.cardButton, path, 'A button has no label.');
    }
  }
}

/**
 * Checks a card against Discord's published rules. The size is checked by the caller,
 * because only the caller knows the text as written in the page.
 */
export function validateCard(payload: unknown, pictures?: CardMedia): CardProblem[] {
  const walker = new Walker();
  const root = isObject(payload) ? payload.component : undefined;
  if (!isObject(root) || root.type !== 17) {
    walker.add(RULES.cardRoot, 'component', 'The card must have exactly one container at the top.');
    return walker.problems;
  }
  walker.walk(root, 'component', new Set([17]));
  const color = root.accent_color ?? 0;
  if (!Number.isInteger(color) || (color as number) < 0 || (color as number) > 0xffffff) {
    walker.add(
      RULES.cardRoot,
      'component.accent_color',
      'The colour is not a whole number from 0 to 16777215.',
    );
  }
  const parts = RULES.cardCount.limit as number;
  if (walker.components > parts) {
    walker.add(
      RULES.cardCount,
      'component',
      'The card has too many parts.',
      String(walker.components),
      String(parts),
    );
  }
  const gallery = RULES.cardGallery.limit as number;
  if (walker.pictures > gallery) {
    walker.add(
      RULES.cardGallery,
      'component',
      'The card has too many pictures.',
      String(walker.pictures),
      String(gallery),
    );
  }
  if (pictures && !walker.problems.length) {
    for (const [url, role] of walker.picturesToCheck) pictures.set(url, role);
  }
  return walker.problems;
}
