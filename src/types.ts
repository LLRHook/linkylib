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

export interface Action {
  label: string;
  url: string;
}

export type Part = 'header' | 'title' | 'text' | 'details' | 'media' | 'actions' | 'footer';
export type CardOptions = boolean | { parts: Part[] };

interface BaseInput {
  /** Absolute http or https address of the page. */
  url: string;
  title?: string;
  /** Built from the details when missing. */
  description?: string;
  /** `markdown` keeps Discord formatting in the card. Other apps always get plain text. */
  descriptionFormat?: 'plain' | 'markdown';
  /** Main picture. Aim for 1200 × 630 pixels under 600 KB. */
  image?: Media;
  /** More pictures for the Discord card, nine at most. */
  images?: Media[];
  author?: Person;
  publishedAt?: string;
  actions?: Action[];
  labels?: Record<string, string>;
  siteName?: string;
  /** `#RRGGBB` */
  accentColor?: string;
  /** For example `en-US`. Sets the date format. */
  locale?: string;
  /** `false` leaves the Discord card out. */
  card?: CardOptions;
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

/** A page with an explicit title and no match-specific fields. */
export interface GenericInput extends BaseInput {
  kind: 'generic';
  title: string;
  /** false omits og:url, the canonical tag, Discord page links and action buttons. Use only public data. */
  link?: boolean;
}

export interface ArticleInput extends BaseInput {
  kind: 'article';
  title: string;
  section?: string;
  readingMinutes?: number;
  updatedAt?: string;
}

export interface Price {
  /** A decimal string, for example "49.90". */
  amount: string;
  currency: string;
}

export interface ProductInput extends BaseInput {
  kind: 'product';
  title: string;
  price?: Price;
  previousPrice?: Price;
  availability?: 'inStock' | 'preorder' | 'soldOut';
  rating?: { value: number; max: number; count?: number };
  brand?: string;
}

export interface EventInput extends BaseInput {
  kind: 'event';
  title: string;
  startsAt: string;
  endsAt?: string;
  /** IANA time zone, for example Europe/Dublin. */
  timeZone: string;
  venue?: string;
  online?: boolean;
  status?: 'scheduled' | 'postponed' | 'cancelled';
  price?: Price;
}

export interface VideoInput extends BaseInput {
  kind: 'video';
  title: string;
  file?: Media;
  durationSeconds?: number;
  views?: number;
}

export interface ProfileInput extends BaseInput {
  kind: 'profile';
  title: string;
  handle?: string;
  avatar?: Media;
  counts?: Stat[];
}

/** Narrow on kind before accessing preset-specific fields. */
export type PreviewInput =
  MatchInput | GenericInput | ArticleInput | ProductInput | EventInput | VideoInput | ProfileInput;

/** Values used by every page that does not set its own. */
export interface SiteDefaults {
  siteName?: string;
  /** `#RRGGBB` */
  accentColor?: string;
  image?: Media;
  locale?: string;
  /** `false` leaves the Discord card out. */
  card?: CardOptions;
  labels?: Record<string, string>;
  /** Throw PreviewError on errors. Warnings remain in the output. */
  strict?: boolean;
  /** Extra address parameters to remove, added to the built-in list. A final `*` matches any ending. */
  trackingParams?: string[];
  /** `false` when the site writes its own canonical link. */
  canonical?: boolean;
}

export type Level = 'error' | 'warning' | 'info';

export type Platform =
  | 'discord'
  | 'whatsapp'
  | 'imessage'
  | 'slack'
  | 'facebook'
  | 'linkedin'
  | 'x'
  | 'telegram'
  | 'signal'
  | 'teams';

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
