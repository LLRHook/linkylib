// Writes the demo site to demo/dist. Set DEMO_BASE_URL to the public address before publishing it.
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { createLinky } from '../dist/index.js';
import { examples } from './pages.ts';

const base = `${(process.env.DEMO_BASE_URL ?? 'http://localhost:4173').replace(/\/+$/, '')}/`;
const at = (path) => new URL(path, base).href;
const out = new URL(process.env.DEMO_OUTPUT_URL ?? 'dist/', import.meta.url);

const linky = createLinky({ siteName: 'linkylib demo', accentColor: '#F59E0B', locale: 'en-US' });

// Invented teams.
const match = {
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
  image: { url: at('match.jpg'), width: 1200, height: 630, alt: 'Football pitch seen from above' },
};

const escapeHtml = (text) =>
  text.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

const page = (head, body) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
${head}
<style>
:root { color-scheme: light dark; }
body { margin: 0 auto; max-width: 40rem; padding: 2rem 1.25rem; font: 1rem/1.6 system-ui, sans-serif; }
img { display: block; width: 100%; height: auto; border-radius: .75rem; }
h1 { font-size: 1.6rem; line-height: 1.25; margin: 1.5rem 0 .25rem; }
dl { display: grid; grid-template-columns: auto 1fr; gap: .25rem 1.25rem; }
dd { margin: 0; font-variant-numeric: tabular-nums; }
pre { overflow-x: auto; padding: 1rem; border: 1px solid #8886; border-radius: .5rem; font-size: .8rem; }
</style>
</head>
<body>
${body}
</body>
</html>
`;

const { html, issues, cardBytes } = linky.preview(match);
if (issues.length > 0) throw new Error(`The demo has issues: ${JSON.stringify(issues, null, 2)}`);

const [home, away] = match.participants;
const matchPage = page(
  `<title>${escapeHtml(home.name)} – ${escapeHtml(away.name)}</title>\n${html}`,
  `<main>
<img src="../match.jpg" width="1200" height="630" alt="${escapeHtml(match.image.alt)}">
<h1>${escapeHtml(home.name)} ${home.score} – ${away.score} ${escapeHtml(away.name)}</h1>
<p>${escapeHtml(match.description)}</p>
<dl>${match.stats.map(({ label, value }) => `<dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value)}</dd>`).join('')}</dl>
<p>Send this page's address in a chat to see its preview. The teams are invented.</p>
<details><summary>What the chat apps read</summary><pre tabindex="0" role="region" aria-label="Preview markup">${escapeHtml(html)}</pre></details>
</main>`,
);

const links = ['<li><a href="match/">Match result</a></li>'];
for (const input of examples(base)) {
  const output = linky.preview(input);
  if (output.issues.length) throw new Error(JSON.stringify(output.issues));
  const title = escapeHtml(input.title);
  const description = output.tags.find((tag) => tag.attributes.property === 'og:description').attributes
    .content;
  const example = page(
    `<title>${title}</title>\n${output.html}`,
    `<main><img src="../match.jpg" width="1200" height="630" alt="${escapeHtml(input.image.alt)}">
<h1>${title}</h1><p>${escapeHtml(description)}</p>
<p>This is a fictional ${input.kind} preview. <a href="../">All examples</a></p>
<details><summary>What the chat apps read</summary><pre tabindex="0" role="region" aria-label="Preview markup">${escapeHtml(output.html)}</pre></details></main>`,
  );
  const dir = new URL(`${input.kind}/`, out);
  mkdirSync(dir, { recursive: true });
  writeFileSync(new URL('index.html', dir), example);
  links.push(`<li><a href="${input.kind}/">${input.kind} · ${title}</a></li>`);
}

const indexPage = page(
  '<title>linkylib demo</title>',
  `<main><h1>linkylib demo</h1><p>One page for each kind of content.</p><ul>${links.join('')}</ul></main>`,
);

mkdirSync(new URL('match/', out), { recursive: true });
writeFileSync(new URL('index.html', out), indexPage);
writeFileSync(new URL('match/index.html', out), matchPage);
copyFileSync(new URL('match.jpg', import.meta.url), new URL('match.jpg', out));
console.log(`demo/dist written for ${base} (card: ${cardBytes} of 3,000 bytes)`);
