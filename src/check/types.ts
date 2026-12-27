import type { Issue, Platform } from '../types.ts';

export type PlatformState = 'ok' | 'warning' | 'error' | 'notChecked';

export interface PlatformResult {
  state: PlatformState;
  /** Why the app was not checked. */
  reason?: string;
}

export interface CheckReport {
  /** The address that was asked. */
  url: string;
  /** The address that answered, after redirects. */
  finalUrl: string;
  checkedAt: string;
  version: string;
  platforms: Record<Platform, PlatformResult>;
  /** Worst first. */
  findings: Issue[];
  /** What the HTML from the server held. */
  seen: { title?: string; description?: string; image?: string; card: boolean };
}

/** A picture as measured. Fields are missing when they could not be measured. */
export interface PictureFacts {
  url: string;
  /** HTTP status, when the server answered. */
  status?: number;
  bytes?: number;
  /** The file is larger than `bytes`: reading stopped there. */
  truncated?: boolean;
  /** `png`, `jpg` and so on, read from the file itself. */
  type?: string;
  width?: number;
  height?: number;
  /** Why something could not be measured. */
  problem?: string;
}

/** Everything known about one page before the rules are applied. */
export interface PageFacts {
  requestedUrl: string;
  finalUrl: string;
  status?: number;
  redirects?: number;
  /** The redirect limit was reached and no page was read. */
  tooManyRedirects?: boolean;
  /** The time budget ran out before the page and its pictures were read. */
  timedOut?: boolean;
  contentType?: string;
  attachment?: boolean;
  html?: string;
  pageBytes?: number;
  pageTruncated?: boolean;
  pictures?: ReadonlyMap<string, PictureFacts>;
  /** JSON of a card that the page only links to. */
  linkedCard?: { text?: string; problem?: string };
}
