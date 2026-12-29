import { scriptText } from '../head.ts';
import type { Issues } from '../issues.ts';
import { type CleanMedia, ratio } from '../media.ts';
import type { Content, Row } from '../presets/content.ts';
import { LIMITS } from '../rules.ts';
import { byteLength, cut, escapeMarkdown } from '../text.ts';
import type { Action, DiscordCard, DiscordComponent, Part, Tag } from '../types.ts';
import { validateCard } from './validate.ts';

const text = (content: string): DiscordComponent => ({ type: 10, content });

const picture = (media: CleanMedia): Record<string, unknown> => ({
  media: { url: media.url },
  ...(media.alt ? { description: cut(media.alt, LIMITS.cardAlt) } : {}),
});

/** What is left of the content after shortening. */
interface Draft {
  actions: Action[];
  gallery: CleanMedia[];
  text: string;
  rows: Row[];
  footer: string[];
}

function header(content: Content): string {
  const { author } = content;
  const who = author
    ? [`**${escapeMarkdown(author.name)}**`, author.handle && `@${escapeMarkdown(author.handle)}`]
    : [content.siteName && `**${escapeMarkdown(cut(content.siteName, LIMITS.siteName))}**`];
  // Round brackets would end the link early.
  const address = content.url?.replace(/\(/g, '%28').replace(/\)/g, '%29');
  return [...who, address && `[${escapeMarkdown(content.label)}](${address})`].filter(Boolean).join(' ');
}

function build(content: Content, draft: Draft, thumbnail: CleanMedia | undefined): DiscordCard {
  const parts = new Map<Part, DiscordComponent>();
  const heading = header(content);
  if (heading) parts.set('header', text(heading));
  parts.set('title', text(`### ${escapeMarkdown(content.title)}`));
  if (draft.text) parts.set('text', text(content.textIsMarkdown ? draft.text : escapeMarkdown(draft.text)));
  if (draft.rows.length) {
    const rows = draft.rows.map(({ label, value }) =>
      `**${escapeMarkdown(label)}** ${escapeMarkdown(value)}`.trim(),
    );
    parts.set('details', text(rows.join('\n')));
  }
  if (draft.gallery.length) parts.set('media', { type: 12, items: draft.gallery.map(picture) });
  if (draft.actions.length) {
    parts.set('actions', {
      type: 1,
      components: draft.actions.map(({ label, url }) => ({ type: 2, style: 5, label, url })),
    });
  }
  if (draft.footer.length) parts.set('footer', text(`-# ${draft.footer.map(escapeMarkdown).join(' · ')}`));
  const components = content.parts.flatMap((part) => parts.get(part) ?? []);
  if (thumbnail) {
    const at = components.findIndex((part) => part === parts.get('header') || part === parts.get('title'));
    if (at >= 0) {
      const count =
        components[at] === parts.get('header') && components[at + 1] === parts.get('title') ? 2 : 1;
      const top = components.splice(at, count);
      components.splice(at, 0, { type: 9, components: top, accessory: { type: 11, ...picture(thumbnail) } });
    }
  }
  return {
    component: {
      type: 17,
      ...(content.accentColor ? { accent_color: Number.parseInt(content.accentColor.slice(1), 16) } : {}),
      components,
    },
  };
}

/** Size of the card as it is written in the page, escapes included. */
export const sizeOf = (card: DiscordCard): number => byteLength(scriptText(JSON.stringify(card)));

/** The shortening steps in the fixed order of DATA_CONTRACTS ENT-009. Each names the part it cut, if any. */
function shorteningSteps(draft: Draft, pictures: number): (() => string | undefined)[] {
  const cutText = (max: number) => () => {
    if (draft.text.length <= max) return undefined;
    draft.text = max ? cut(draft.text, max) : '';
    return 'text';
  };
  const cutRows = (max: number) => () => {
    if (draft.rows.length <= max) return undefined;
    draft.rows = draft.rows.slice(0, max);
    return 'details';
  };
  const dropPicture = () => {
    draft.gallery = draft.gallery.slice(0, -1);
    return 'media';
  };
  const dropFooter = () => {
    if (!draft.footer.length) return undefined;
    draft.footer = [];
    return 'footer';
  };
  return [
    ...Array.from({ length: Math.max(0, draft.gallery.length - pictures) }, () => dropPicture),
    cutText(600),
    cutText(300),
    cutText(150),
    cutRows(6),
    cutRows(3),
    dropFooter,
    ...draft.actions.map(() => () => {
      draft.actions = draft.actions.slice(0, -1);
      return 'actions';
    }),
    cutText(0),
    cutRows(0),
  ];
}

/** Builds the card, shortens it until it fits, or leaves it out. */
export function discordCard(
  content: Content,
  issues: Issues,
): { card: DiscordCard; bytes: number } | undefined {
  const image = content.file ?? content.image;
  const square = image && !content.file && (ratio(image) ?? LIMITS.wideRatio) < LIMITS.wideRatio;
  const thumbnail =
    content.parts.includes('media') &&
    (content.parts.includes('title') || (content.parts.includes('header') && header(content)))
      ? (content.avatar ?? (square ? image : undefined))
      : undefined;
  const main = image && image !== thumbnail ? [image] : [];
  const draft: Draft = {
    gallery: content.parts.includes('media') ? [...main, ...content.images] : [],
    text: content.parts.includes('text') ? content.text : '',
    rows: content.parts.includes('details') ? content.rows : [],
    footer: content.parts.includes('footer') ? content.footer : [],
    actions: content.parts.includes('actions') ? content.actions : [],
  };

  const shortened = new Set<string>();
  let card = build(content, draft, thumbnail);
  let bytes = sizeOf(card);
  for (const step of shorteningSteps(draft, main.length)) {
    if (bytes <= LIMITS.cardBytes) break;
    const part = step();
    if (!part) continue;
    shortened.add(part);
    card = build(content, draft, thumbnail);
    bytes = sizeOf(card);
  }

  const problem = validateCard(card)[0];
  if (bytes > LIMITS.cardBytes || problem) {
    issues.add(
      'error',
      'card.omitted',
      'card',
      problem
        ? `The Discord card is left out: ${problem.message}`
        : 'The Discord card is left out because it is still too large.',
      'Shorten the title and the addresses. The standard preview still works.',
      { measured: `${bytes} bytes`, limit: `${LIMITS.cardBytes} bytes` },
    );
    return undefined;
  }
  for (const part of shortened) {
    issues.add(
      'warning',
      'card.shortened',
      part,
      `The ${part} part of the Discord card was cut to fit.`,
      'Send less content if you want to choose what is shown.',
      { limit: `${LIMITS.cardBytes} bytes` },
    );
  }
  return { card, bytes };
}

export const cardTag = (card: DiscordCard): Tag => ({
  tag: 'script',
  attributes: { id: 'discord:component-embed', type: 'application/json' },
  content: JSON.stringify(card),
});
