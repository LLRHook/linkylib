import { preview } from 'linkylib';
import { DiscordCardScript, toNextMetadata, toNextViewport } from 'linkylib/next';

const base = process.env.EXAMPLE_URL ?? 'https://park.example/';
const output = preview({
  kind: 'generic',
  url: base,
  title: 'Visit Harbor Park',
  description: 'Find opening hours, accessible entrances and directions.',
  image: {
    url: new URL('match.jpg', base).href,
    width: 1200,
    height: 630,
    alt: 'Football pitch seen from above',
  },
  accentColor: '#328983',
});

export function generateMetadata() {
  return toNextMetadata(output);
}

export const viewport = toNextViewport(output);

export default function Page() {
  return (
    <main>
      <h1>Visit Harbor Park</h1>
      <p>Open daily from 9 am.</p>
      <DiscordCardScript output={output} />
    </main>
  );
}
