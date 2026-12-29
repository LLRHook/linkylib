import type { PreviewInput } from '../src/index.ts';

/** Invented examples sharing the same public photograph. */
export function examples(base: string) {
  const image = {
    url: new URL('match.jpg', base).href,
    width: 1200,
    height: 630,
    alt: 'Football pitch seen from above',
  };
  const url = (kind: string) => new URL(`${kind}/`, base).href;
  return [
    {
      kind: 'generic',
      title: 'Harbor Park',
      description: 'Find opening hours and directions to the grounds.',
      url: url('generic'),
      image,
    },
    {
      kind: 'article',
      title: 'How we keep the pitch green',
      url: url('article'),
      image,
      author: { name: 'Harbor Park staff' },
      publishedAt: '2026-12-18T10:00:00Z',
      readingMinutes: 4,
      section: 'Grounds',
    },
    {
      kind: 'product',
      title: 'Harbor Park photo print',
      url: url('product'),
      image,
      locale: 'en-IE',
      price: { amount: '49.90', currency: 'EUR' },
      availability: 'inStock',
    },
    {
      kind: 'event',
      title: 'A walk around Harbor Park',
      url: url('event'),
      image,
      startsAt: '2027-05-15T14:00:00Z',
      timeZone: 'America/New_York',
      venue: 'North gate',
    },
    {
      kind: 'video',
      title: 'Aerial tour of the grounds',
      url: url('video'),
      image,
      durationSeconds: 245,
      author: { name: 'Park Films' },
    },
    {
      kind: 'profile',
      title: 'Harbor Park grounds crew',
      url: url('profile'),
      image,
      handle: 'harborcrew',
      counts: [{ label: 'Posts', value: '12' }],
    },
  ] satisfies PreviewInput[];
}
