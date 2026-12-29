import type { CleanMedia } from '../media.ts';
import type { Action, Part } from '../types.ts';

export interface Row {
  label: string;
  value: string;
}

/** What a preset makes of an input. The encoders know nothing about kinds. */
export interface Content {
  /** Clean page address, absent when generated links are disabled. */
  url?: string;
  actions: Action[];
  parts: readonly Part[];
  file?: CleanMedia;
  article?: Record<string, string>;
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
  author?: { name: string; handle: string };
  image?: CleanMedia;
  file?: CleanMedia;
  article?: Record<string, string>;
  label: string;
  ogType: string;
  title: string;
  /** Pieces of the built description, best first. */
  summary: string[];
  rows: Row[];
  footer: string[];
  avatar?: CleanMedia;
}
