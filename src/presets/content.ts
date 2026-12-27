import type { CleanMedia } from '../media.ts';

export interface Row {
  label: string;
  value: string;
}

/** What a preset makes of an input. The encoders know nothing about kinds. */
export interface Content {
  /** Clean address of the page. */
  url: string;
  title: string;
  /** Never empty. */
  description: string;
  /** Only the description that the input gave, for the card. */
  text: string;
  textIsMarkdown: boolean;
  /** The kind in words, shown as a link to the page. */
  label: string;
  siteName: string;
  author?: { name: string; handle: string };
  avatar?: CleanMedia;
  image?: CleanMedia;
  images: CleanMedia[];
  rows: Row[];
  footer: string[];
  ogType: string;
  accentColor?: string;
  ogLocale?: string;
}

/** The parts that differ by kind. */
export interface Preset {
  label: string;
  ogType: string;
  title: string;
  /** Pieces of the built description, best first. */
  summary: string[];
  rows: Row[];
  footer: string[];
  avatar?: CleanMedia;
}
