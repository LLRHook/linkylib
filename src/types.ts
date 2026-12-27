/** A picture or video file, given by its direct address. */
export interface Media {
  /** Absolute http or https address of the file itself, not of a page. */
  url: string;
  /** Pixels. Give both or neither. */
  width?: number;
  height?: number;
  /** What the picture shows, for people who cannot see it. */
  alt?: string;
  /** MIME type. Guessed from the file name when missing. */
  type?: string;
}

export interface Person {
  name: string;
  /** Without `@`. */
  handle?: string;
  url?: string;
  avatar?: Media;
}

export interface Participant {
  name: string;
  /** Text, so `112.4`, `24` and `6–4 6–3` all work. */
  score?: string;
  result?: 'win' | 'loss' | 'draw';
  avatar?: Media;
}

export interface Stat {
  label: string;
  value: string;
}

interface BaseInput {
  /** Absolute http or https address of the page. */
  url: string;
  title?: string;
  /** Built from the details when missing. */
  description?: string;
  /** `markdown` keeps Discord formatting in the card. Other apps always get plain text. */
  descriptionFormat?: 'plain' | 'markdown';
  /** Main picture. 1200 × 630 pixels under 600 KB works in every app. */
  image?: Media;
  /** More pictures for the Discord card, nine at most. */
  images?: Media[];
  author?: Person;
  siteName?: string;
  /** `#RRGGBB` */
  accentColor?: string;
  /** For example `en-US`. Sets the date format. */
  locale?: string;
  /** `false` leaves the Discord card out. */
  card?: boolean;
}

/** The result of a game or match. */
export interface MatchInput extends BaseInput {
  kind: 'match';
  /** One to ten people or teams, in the order to show them. */
  participants: Participant[];
  /** For example `Final`. */
  status?: string;
  /** Twelve at most. */
  stats?: Stat[];
  competition?: string;
  /** RFC 3339, for example `2026-12-20T18:00:00-05:00`. */
  playedAt?: string;
}

/** What a site says about one page. */
export type PreviewInput = MatchInput;

/** Values used by every page that does not set its own. */
export interface SiteDefaults {
  siteName?: string;
  /** `#RRGGBB` */
  accentColor?: string;
  image?: Media;
  locale?: string;
  /** `false` leaves the Discord card out. */
  card?: boolean;
  /** Extra address parameters to remove, added to the built-in list. A final `*` matches any ending. */
  trackingParams?: string[];
  /** `false` when the site writes its own canonical link. */
  canonical?: boolean;
}

export type Level = 'error' | 'warning' | 'info';

export type Platform =
  'discord' | 'whatsapp' | 'imessage' | 'slack' | 'facebook' | 'linkedin' | 'x' | 'telegram';

export interface Issue {
  /** Stable name of the problem. */
  code: string;
  /** `error`: at least one app shows no preview or no card. */
  level: Level;
  /** Missing when every app is affected. */
  platform?: Platform;
  /** The field, tag or file the issue is about. */
  subject?: string;
  measured?: string;
  limit?: string;
  message: string;
  fix: string;
  /** The app's own documentation of the rule. */
  source?: string;
}

export interface Tag {
  tag: 'meta' | 'link' | 'script';
  attributes: Record<string, string>;
  content?: string;
}

export interface DiscordComponent {
  type: number;
  [key: string]: unknown;
}

/** Discord's own payload for a component embed. */
export interface DiscordCard {
  component: DiscordComponent;
}

export interface PreviewOutput {
  tags: Tag[];
  /** The same tags as HTML, ready for `<head>`. */
  html: string;
  card?: DiscordCard;
  /** Size of the card as written in the page. Discord allows 3,000. */
  cardBytes?: number;
  issues: Issue[];
}
