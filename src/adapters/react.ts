import { createElement, Fragment, type ReactElement } from 'react';
import { scriptText } from '../head.ts';
import type { PreviewOutput } from '../types.ts';

export interface PreviewProps {
  output: PreviewOutput;
}

/** Only serialize a generated card, never executable script markup supplied by a page. */
export function DiscordCardScript({ output }: PreviewProps): ReactElement | null {
  if (!output.card) return null;
  return createElement(
    'script',
    {
      id: 'discord:component-embed',
      type: 'application/json',
    },
    scriptText(JSON.stringify(output.card)),
  );
}

/** Render in the server document head, before hydration. */
export function LinkPreview({ output }: PreviewProps): ReactElement {
  const elements: ReactElement[] = [];
  for (const { tag, attributes } of output.tags) {
    const { property, name, content, href, rel } = attributes;
    if (tag === 'meta') {
      elements.push(createElement('meta', { key: property ?? name, property, name, content }));
    } else if (tag === 'link' && rel === 'canonical') {
      elements.push(createElement('link', { key: 'canonical', rel, href }));
    }
  }
  return createElement(Fragment, null, ...elements, DiscordCardScript({ output }));
}
