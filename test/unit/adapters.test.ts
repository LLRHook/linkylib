import { Parser } from 'htmlparser2';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test } from 'vitest';
import { examples } from '../../demo/pages.ts';
import { DiscordCardScript, toNextMetadata, toNextViewport } from '../../src/adapters/next.ts';
import { LinkPreview } from '../../src/adapters/react.ts';
import { preview, type Tag } from '../../src/index.ts';
import { FULL, GENERIC, SOLO } from '../samples.ts';

// React may hoist <link> or reorder attributes. Compare decoded DOM values.
function tags(html: string) {
  const found: Tag[] = [];
  const parser = new Parser({
    onopentag(name, attributes) {
      if (name === 'meta' || name === 'link' || name === 'script') found.push({ tag: name, attributes });
      else throw new Error(`Unexpected element ${name}`);
    },
    ontext(text) {
      const last = found.at(-1);
      if (last?.tag === 'script') last.content = (last.content ?? '') + text;
    },
  });
  parser.end(html);
  for (const tag of found) if (tag.content) tag.content = JSON.stringify(JSON.parse(tag.content));
  return found;
}

test.each([SOLO, FULL, GENERIC, ...examples('https://park.example/')])(
  'React 19 SSR renders the $kind tags (FR-027)',
  (input) => {
    const output = preview(input);
    const rendered = renderToStaticMarkup(createElement(LinkPreview, { output }));
    const actual = tags(rendered);
    expect(actual).toHaveLength(output.tags.length);
    expect(actual).toEqual(expect.arrayContaining(output.tags));
    const metadata = toNextMetadata(output);
    expect(metadata.title).toEqual({ absolute: output.tags[0]?.attributes.content });
    expect(metadata.openGraph?.url).toEqual(
      output.tags.find((t) => t.attributes.property === 'og:url')?.attributes.content ?? null,
    );
  },
);

test('scripts cannot terminate the card or inject markup during SSR', () => {
  const output = preview({ ...GENERIC, description: '</script><img src=x onerror="alert(1)"> & \u2028' });
  const html = renderToStaticMarkup(createElement(DiscordCardScript, { output }));
  expect(html.match(/<\/script>/g)).toHaveLength(1);
  expect(html).not.toContain('<img');
  expect(JSON.parse(tags(html)[0]?.content ?? '')).toEqual(output.card);
});

test('Next preserves article details, direct video, opt-outs and separate viewport metadata', () => {
  const article = preview({
    kind: 'article',
    url: SOLO.url,
    title: 'Report',
    section: 'News',
    author: { name: 'Taylor' },
    publishedAt: '2026-05-05T12:00:00Z',
    accentColor: '#112233',
  });
  expect(toNextMetadata(article).openGraph).toMatchObject({
    type: 'article',
    section: 'News',
    authors: 'Taylor',
    publishedTime: '2026-05-05T12:00:00Z',
  });
  expect(toNextViewport(article)).toEqual({ themeColor: '#112233' });
  const video = preview({
    kind: 'video',
    url: SOLO.url,
    title: 'Video',
    file: { url: 'https://a.example/a.mp4', width: 800, height: 450 },
  });
  expect(toNextMetadata(video).openGraph).toMatchObject({
    type: 'video.other',
    videos: [{ url: 'https://a.example/a.mp4', width: '800', height: '450', type: 'video/mp4' }],
  });
  const noLinks = preview({ ...GENERIC, card: false });
  expect(toNextMetadata(noLinks)).toMatchObject({
    alternates: { canonical: null },
    openGraph: { url: null },
  });
  expect(toNextViewport(noLinks)).toEqual({});
  expect(renderToStaticMarkup(createElement(DiscordCardScript, { output: noLinks }))).toBe('');
  expect(toNextMetadata(preview({ ...GENERIC, url: 'invalid' }))).toEqual({});
});
