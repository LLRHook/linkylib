import type { Issues } from './issues.ts';
import { type CleanMedia, ratio } from './media.ts';
import type { Content } from './presets/content.ts';
import { LIMITS } from './rules.ts';
import { cut } from './text.ts';
import type { Tag } from './types.ts';

function largePicture(image: CleanMedia | undefined, ogType: string): boolean {
  if (!image || ogType === 'profile') return false;
  const shape = ratio(image);
  return shape === undefined || shape >= LIMITS.wideRatio;
}

/** The tags that every app other than Discord reads, and that Discord falls back to. */
export function standardTags(content: Content, canonical: boolean, issues: Issues): Tag[] {
  const tags: Tag[] = [];
  const shorten = (value: string, max: number, name: string): string => {
    if (value.length > max) {
      issues.add('warning', 'value.shortened', name, `${name} is cut to ${max} characters.`, 'Shorten it.', {
        measured: `${value.length} characters`,
        limit: `${max} characters`,
      });
    }
    return cut(value, max);
  };
  const og = (name: string, value: string | number | undefined): void => {
    if (value) tags.push({ tag: 'meta', attributes: { property: `og:${name}`, content: String(value) } });
  };
  const named = (name: string, value: string | undefined): void => {
    if (value) tags.push({ tag: 'meta', attributes: { name, content: value } });
  };

  const description = shorten(content.description.replace(/\n+/g, ' '), LIMITS.description, 'og:description');
  og('title', shorten(content.title, LIMITS.title, 'og:title'));
  og('description', description);
  named('description', description);
  og('url', content.url);
  if (canonical && content.url)
    tags.push({ tag: 'link', attributes: { rel: 'canonical', href: content.url } });
  og('type', content.ogType);
  og('site_name', shorten(content.siteName, LIMITS.siteName, 'og:site_name'));
  og('locale', content.ogLocale);
  if (content.image) {
    og('image', content.image.url);
    og('image:type', content.image.type);
    og('image:width', content.image.width);
    og('image:height', content.image.height);
    og('image:alt', shorten(content.image.alt, LIMITS.alt, 'og:image:alt'));
  }
  if (content.file) {
    og('video', content.file.url);
    og('video:type', content.file.type);
    og('video:width', content.file.width);
    og('video:height', content.file.height);
  }
  for (const [name, value] of Object.entries(content.article ?? {})) {
    if (value) tags.push({ tag: 'meta', attributes: { property: `article:${name}`, content: value } });
  }
  named('twitter:card', largePicture(content.image, content.ogType) ? 'summary_large_image' : 'summary');
  named('theme-color', content.accentColor);
  return tags;
}
