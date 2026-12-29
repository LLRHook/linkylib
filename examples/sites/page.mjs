/** One invented article, shared by the three sites. `siteUrl` is the public address of the site. */
export const article = (siteUrl) => ({
  kind: 'article',
  title: 'How we keep the pitch green',
  description: 'Mowing, watering & "rest days": a week with the Harbor Park grounds crew.',
  url: new URL('/', siteUrl).href,
  siteName: 'Harbor Park',
  image: {
    url: new URL('/match.jpg', siteUrl).href,
    width: 1200,
    height: 630,
    alt: 'Football pitch seen from above',
  },
  author: { name: 'Harbor Park staff' },
  publishedAt: '2026-12-18T10:00:00Z',
  readingMinutes: 4,
  section: 'Grounds',
});
