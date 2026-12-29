import type { Level, Platform } from './types.ts';

const DISCORD_CARD = 'https://docs.discord.com/developers/link-previews/component-embeds';
const DISCORD = 'https://docs.discord.com/developers/link-previews/overview';
const WHATSAPP = 'https://developers.facebook.com/documentation/business-messaging/whatsapp/link-previews/';
const APPLE = 'https://developer.apple.com/documentation/technotes/tn3156-create-rich-previews-for-messages';
const SLACK = 'https://docs.slack.dev/messaging/unfurling-links-in-messages/';
const FACEBOOK = 'https://developers.facebook.com/docs/sharing/webmasters/images';
const LINKEDIN = 'https://www.linkedin.com/help/linkedin/answer/a521928';
const OPEN_GRAPH = 'https://ogp.me/';

export interface PlatformRule {
  id: string;
  /** Missing when the rule holds for every app. */
  platform?: Platform;
  level: Level;
  limit?: number;
  source: string;
  /** Day on which the rule was last compared with its source. */
  verifiedOn: string;
}

const READ = '2026-12-27';

function rule(id: string, level: Level, source: string, limit?: number): PlatformRule {
  const owner = id.slice(0, id.indexOf('.'));
  return {
    id,
    level,
    source,
    verifiedOn: READ,
    ...(owner === 'page' ? {} : { platform: owner as Platform }),
    ...(limit === undefined ? {} : { limit }),
  };
}

/** Published limits of each app. Both the encoders and the checker read them from here. */
export const RULES = {
  pageTags: rule('page.tags', 'error', OPEN_GRAPH),
  pageImage: rule('page.image', 'error', OPEN_GRAPH),

  cardJson: rule('discord.card.json', 'error', DISCORD_CARD),
  cardBytes: rule('discord.card.bytes', 'error', DISCORD_CARD, 3_000),
  cardRoot: rule('discord.card.root', 'error', DISCORD_CARD),
  cardCount: rule('discord.card.count', 'error', DISCORD_CARD, 40),
  cardTypes: rule('discord.card.types', 'error', DISCORD_CARD),
  cardButton: rule('discord.card.button', 'error', DISCORD_CARD, 5),
  cardSection: rule('discord.card.section', 'error', DISCORD_CARD, 3),
  cardGallery: rule('discord.card.gallery', 'error', DISCORD_CARD, 10),
  cardMedia: rule('discord.card.media', 'error', DISCORD_CARD, 2_048),

  discordStatus: rule('discord.status', 'error', DISCORD),
  discordRedirects: rule('discord.redirects', 'error', DISCORD, 5),
  discordTime: rule('discord.time', 'error', DISCORD, 10_000),
  discordType: rule('discord.type', 'error', DISCORD),
  discordSiteName: rule('discord.sitename', 'error', DISCORD, 256),
  discordAlt: rule('discord.alt', 'error', DISCORD, 4_096),
  discordAddress: rule('discord.address', 'error', DISCORD, 2_048),
  discordTitle: rule('discord.title', 'info', DISCORD, 70),
  discordDescription: rule('discord.description', 'info', DISCORD, 350),

  whatsappRequired: rule('whatsapp.required', 'error', WHATSAPP),
  whatsappPosition: rule('whatsapp.position', 'error', WHATSAPP, 300_000),
  whatsappImageBytes: rule('whatsapp.image.bytes', 'error', WHATSAPP, 600_000),
  whatsappImageWidth: rule('whatsapp.image.width', 'warning', WHATSAPP, 300),
  whatsappImageRatio: rule('whatsapp.image.ratio', 'warning', WHATSAPP, 4),
  whatsappImageAddress: rule('whatsapp.image.address', 'error', WHATSAPP),
  whatsappDescription: rule('whatsapp.description', 'info', WHATSAPP, 80),

  imessageTitle: rule('imessage.title', 'warning', APPLE),
  imessageImageWidth: rule('imessage.image.width', 'warning', APPLE, 900),
  imessagePageBytes: rule('imessage.page.bytes', 'error', APPLE, 1_000_000),
  imessageFilesBytes: rule('imessage.files.bytes', 'error', APPLE, 10_000_000),
  imessageMetaRefresh: rule('imessage.metarefresh', 'error', APPLE),

  slackTags: rule('slack.tags', 'error', SLACK),

  facebookImagePixels: rule('facebook.image.pixels', 'error', FACEBOOK, 200),
  facebookImageBytes: rule('facebook.image.bytes', 'error', FACEBOOK, 8_000_000),
  facebookImageShape: rule('facebook.image.shape', 'info', FACEBOOK),

  linkedinRequired: rule('linkedin.required', 'error', LINKEDIN),
  linkedinImageBytes: rule('linkedin.image.bytes', 'error', LINKEDIN, 5_000_000),
  linkedinImagePixels: rule('linkedin.image.pixels', 'warning', LINKEDIN),
} satisfies Record<string, PlatformRule>;

/** Limits that the encoders apply. */
export const LIMITS = {
  cardBytes: RULES.cardBytes.limit as number,
  cardComponents: RULES.cardCount.limit as number,
  cardGallery: RULES.cardGallery.limit as number,
  cardAlt: 1_024,
  address: RULES.discordAddress.limit as number,
  siteName: RULES.discordSiteName.limit as number,
  alt: RULES.discordAlt.limit as number,
  buttonLabel: 80,
  buttonAddress: 512,
  buttonsPerRow: 5,
  /** Our own caps, far above what any app shows. They keep the tags near the top of the page. */
  title: 300,
  description: 1_000,
  participants: 10,
  stats: 12,
  /** Width ÷ height from which a picture is shown large. */
  wideRatio: 1.5,
} as const;

/** File types that Discord can show, by file ending. */
export const MEDIA_TYPES: Readonly<Record<string, string>> = {
  png: 'image/png',
  gif: 'image/gif',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  avif: 'image/avif',
  mp4: 'video/mp4',
  webm: 'video/webm',
  mov: 'video/quicktime',
};

/** Codes of the issues that `preview()` returns. */
export const ISSUE_CODES = [
  'url.invalid',
  'defaults.invalid',
  'kind.unknown',
  'title.missing',
  'card.omitted',
  'card.shortened',
  'card.part.unknown',
  'image.missing',
  'image.alt.missing',
  'value.shortened',
  'value.dropped',
  'field.unknown',
] as const;
export type IssueCode = (typeof ISSUE_CODES)[number];
