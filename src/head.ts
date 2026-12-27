import type { Tag } from './types.ts';

const HTML: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

const attribute = (value: string): string =>
  value
    .toWellFormed()
    // biome-ignore lint/suspicious/noControlCharactersInRegex: not allowed in HTML
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')
    .replace(/[&<>"']/g, (character) => HTML[character] as string);

/** JSON text that cannot close its script element. Inside JSON these characters only occur in strings. */
export const scriptText = (json: string): string =>
  json.replace(
    /[<>&\u2028\u2029]/g,
    (character) => `\\u${character.charCodeAt(0).toString(16).padStart(4, '0')}`,
  );

/** Writes tags as HTML. Every value is escaped; scripts are written only when they hold JSON. */
export function toHtml(tags: readonly Tag[]): string {
  const lines: string[] = [];
  for (const { tag, attributes, content } of tags) {
    if (tag !== 'meta' && tag !== 'link' && tag !== 'script') continue;
    if (tag === 'script' && !/^application\/(?:[\w.-]+\+)?json$/i.test(attributes.type ?? '')) continue;
    const list = Object.entries(attributes)
      .filter(([name]) => /^[a-z][a-z0-9:-]*$/i.test(name))
      .map(([name, value]) => ` ${name}="${attribute(String(value))}"`)
      .join('');
    lines.push(tag === 'script' ? `<script${list}>${scriptText(content ?? '')}</script>` : `<${tag}${list}>`);
  }
  return lines.join('\n');
}
