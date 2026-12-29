import { createLinky } from 'linkylib';

export const KINDS = ['match', 'generic', 'article', 'product', 'event', 'video', 'profile'];

const escapeHtml = (text) =>
  text.replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]);

const normalizeBase = (baseUrl) => `${baseUrl.replace(/\/+$/, '')}/`;

/** Synthetic example inputs sharing the local 1200x630 demo image. */
export function buildInputs(baseUrl) {
  const base = normalizeBase(baseUrl);
  const at = (path) => new URL(path, base).href;
  const image = {
    url: at('match.jpg'),
    width: 1200,
    height: 630,
    alt: 'Football pitch seen from above',
  };

  return {
    match: {
      kind: 'match',
      url: at('match/'),
      description: 'Two late goals turned it around for the home side.',
      participants: [
        { name: 'Harbor Lions', score: '3', result: 'win' },
        { name: 'Mill City Bears', score: '2', result: 'loss' },
      ],
      status: 'Final',
      stats: [
        { label: 'Shots', value: '14 – 9' },
        { label: 'Possession', value: '56 % – 44 %' },
        { label: 'Corners', value: '7 – 3' },
      ],
      competition: 'Harbor League, week 9',
      playedAt: '2026-12-20T18:00:00-05:00',
      image,
    },
    generic: {
      kind: 'generic',
      title: 'Harbor Park',
      description: 'Find opening hours and directions to the grounds.',
      url: at('generic/'),
      image,
    },
    article: {
      kind: 'article',
      title: 'How we keep the pitch green',
      url: at('article/'),
      image,
      author: { name: 'Harbor Park staff' },
      publishedAt: '2026-12-18T10:00:00Z',
      readingMinutes: 4,
      section: 'Grounds',
    },
    product: {
      kind: 'product',
      title: 'Harbor Park photo print',
      url: at('product/'),
      image,
      locale: 'en-IE',
      price: { amount: '49.90', currency: 'EUR' },
      availability: 'inStock',
    },
    event: {
      kind: 'event',
      title: 'A walk around Harbor Park',
      url: at('event/'),
      image,
      startsAt: '2027-05-15T14:00:00Z',
      timeZone: 'America/New_York',
      venue: 'North gate',
    },
    video: {
      kind: 'video',
      title: 'Aerial tour of the grounds',
      url: at('video/'),
      image,
      durationSeconds: 245,
      author: { name: 'Park Films' },
    },
    profile: {
      kind: 'profile',
      title: 'Harbor Park grounds crew',
      url: at('profile/'),
      image,
      handle: 'harborcrew',
      counts: [{ label: 'Posts', value: '12' }],
    },
  };
}

function shell(title, head, body) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)}</title>
${head}
</head>
<body>
${body}
</body>
</html>
`;
}

export function renderIndex(runtimeName) {
  const items = KINDS.map((kind) => `<li><a href="/${kind}/">${kind}</a></li>`).join('');
  return shell(
    `linkylib ${runtimeName} example`,
    '',
    `<main><h1>linkylib ${escapeHtml(runtimeName)} example</h1><ul>${items}</ul></main>`,
  );
}

export function renderPage(runtimeName, baseUrl, kind) {
  const inputs = buildInputs(baseUrl);
  const input = inputs[kind];
  if (!input) return undefined;

  const linky = createLinky({
    siteName: `linkylib ${runtimeName} example`,
    accentColor: '#F59E0B',
    locale: 'en-US',
  });
  const output = linky.preview(input);
  if (output.issues.length > 0) {
    throw new Error(`Unexpected preview issues for ${kind}: ${JSON.stringify(output.issues)}`);
  }

  const ogTitle =
    output.tags.find((tag) => tag.attributes.property === 'og:title')?.attributes.content ?? kind;
  const ogDescription =
    output.tags.find((tag) => tag.attributes.property === 'og:description')?.attributes.content ?? '';

  return shell(
    ogTitle,
    output.html,
    `<main>
<img src="/match.jpg" width="1200" height="630" alt="${escapeHtml(input.image.alt)}">
<h1>${escapeHtml(ogTitle)}</h1>
<p>${escapeHtml(ogDescription)}</p>
<p>Synthetic ${escapeHtml(kind)} page rendered by ${escapeHtml(runtimeName)}.</p>
</main>`,
  );
}
