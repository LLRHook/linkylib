import type { GenericInput, MatchInput, SiteDefaults } from '../src/index.ts';

export const GENERIC: GenericInput = {
  kind: 'generic',
  url: 'https://viewer.example/',
  title: 'A bill to split',
  description: 'Open the receipt and see your share. No account needed.',
  image: {
    url: 'https://viewer.example/share/bill.png',
    width: 1200,
    height: 630,
    alt: 'A shared receipt with a check mark',
  },
  link: false,
};

export const VIEWER: SiteDefaults = {
  siteName: 'Shared viewer',
  accentColor: '#328983',
  locale: 'en-US',
  canonical: false,
};

export const SITE: SiteDefaults = { siteName: 'Sunday Dimes', accentColor: '#F59E0B' };

export const SOLO: MatchInput = {
  kind: 'match',
  url: 'https://dimes.example/r/8412',
  participants: [{ name: 'Maya Chen', score: '112.4' }],
  status: 'Final',
  stats: [
    { label: 'Completions', value: '18/24' },
    { label: 'Yards', value: '263' },
  ],
  image: { url: 'https://dimes.example/r/8412.png', width: 1200, height: 630, alt: 'Result card' },
};

/** Every field filled. */
export const FULL: MatchInput = {
  kind: 'match',
  url: 'https://league.example/games/77?tab=box&utm_source=share#top',
  description: 'A late field goal decided it.\nNext game on Sunday.',
  participants: [
    { name: 'Harbor Lions', score: '24', result: 'win' },
    { name: 'Mill City Bears', score: '17', result: 'loss' },
  ],
  status: 'Final',
  stats: [
    { label: 'Yards', value: '388 – 341' },
    { label: 'Turnovers', value: '1 – 3' },
  ],
  competition: 'Week 9',
  playedAt: '2026-12-20T21:00:00-05:00',
  author: {
    name: 'League Desk',
    handle: '@desk',
    avatar: { url: 'https://league.example/desk.png', width: 200, height: 200, alt: 'Desk logo' },
  },
  image: { url: 'https://league.example/77.jpg', width: 1200, height: 630, alt: 'Stadium at night' },
  images: [{ url: 'https://league.example/77-b.webp', width: 1600, height: 900, alt: 'The kick' }],
  siteName: 'Harbor League',
  accentColor: '#0ea5e9',
  locale: 'en-GB',
};
