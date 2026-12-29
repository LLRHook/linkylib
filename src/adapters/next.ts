import type { Metadata, Viewport } from 'next';
import type { PreviewOutput } from '../types.ts';

export { DiscordCardScript, type PreviewProps } from './react.ts';

/** Build App Router metadata from the already validated and shortened tags. */
export function toNextMetadata(output: PreviewOutput): Metadata {
  const values = new Map<string, string>();
  let canonical: string | null = null;
  for (const { tag, attributes } of output.tags) {
    const { property, name, content, rel, href } = attributes;
    const key = property ?? name;
    if (tag === 'meta' && key && content) values.set(key, content);
    if (tag === 'link' && rel === 'canonical' && href) canonical = href;
  }
  const title = values.get('og:title');
  if (!title) return {};
  const description = values.get('og:description');
  const image = values.get('og:image');
  const video = values.get('og:video');
  const type = values.get('og:type');
  const common = {
    title: { absolute: title },
    description,
    url: values.get('og:url') ?? null,
    siteName: values.get('og:site_name'),
    locale: values.get('og:locale'),
    images: image
      ? [
          {
            url: image,
            type: values.get('og:image:type'),
            alt: values.get('og:image:alt'),
            width: values.get('og:image:width'),
            height: values.get('og:image:height'),
          },
        ]
      : undefined,
    videos: video
      ? [
          {
            url: video,
            type: values.get('og:video:type'),
            width: values.get('og:video:width'),
            height: values.get('og:video:height'),
          },
        ]
      : undefined,
  };
  const openGraph: Metadata['openGraph'] =
    type === 'article'
      ? {
          ...common,
          type,
          publishedTime: values.get('article:published_time'),
          modifiedTime: values.get('article:modified_time'),
          authors: values.get('article:author'),
          section: values.get('article:section'),
        }
      : { ...common, type: type === 'profile' || type === 'video.other' ? type : 'website' };
  return {
    title: common.title,
    description,
    openGraph,
    alternates: { canonical },
    twitter: { card: values.get('twitter:card') === 'summary' ? 'summary' : 'summary_large_image' },
  };
}

/** Next manages theme-color separately from Metadata. */
export function toNextViewport(output: PreviewOutput): Viewport {
  const themeColor = output.tags.find((tag) => tag.attributes.name === 'theme-color')?.attributes.content;
  return themeColor ? { themeColor } : {};
}
