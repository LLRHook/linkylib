const encoder = new TextEncoder();
const segmenter = new Intl.Segmenter('en', { granularity: 'grapheme' });

export const byteLength = (text: string): number => encoder.encode(text).length;

/** Any value as clean text: no control characters, no broken characters, at most one blank line in a row. */
export function cleanText(value: unknown): string {
  if (typeof value !== 'string' && typeof value !== 'number') return '';
  return (
    String(value)
      .toWellFormed()
      .replace(/\r\n?|[\u2028\u2029]/g, '\n')
      // biome-ignore lint/suspicious/noControlCharactersInRegex: removing control characters is the point
      .replace(/[\u0000-\u0009\u000b-\u001f\u007f-\u009f]+/g, ' ')
      .replace(/[^\S\n]+/g, ' ')
      .replace(/ ?\n ?/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim()
  );
}

/** Clean text on one line. */
export const line = (value: unknown): string => cleanText(value).replace(/\n+/g, ' ');

/** Cuts between whole characters and ends with `…`. The result has at most `max` UTF-16 units. */
export function cut(text: string, max: number): string {
  if (text.length <= max) return text;
  let end = 0;
  // One character more than fits is enough; the rest of a long text is never read.
  for (const { index, segment } of segmenter.segment(text.slice(0, max + 64))) {
    if (index + segment.length > max - 1) break;
    end = index + segment.length;
  }
  return `${text.slice(0, end).trimEnd()}…`;
}

/** Shows text in Discord exactly as written. Plain addresses stay as they are, or their links would break. */
export function escapeMarkdown(text: string): string {
  return text
    .replace(/(https?:\/\/[^\s<>\\`|[\]]+)|[\\*_~`|[\]<>]/g, (match, address) => address ?? `\\${match}`)
    .replace(/^(\s*)([#+-])/gm, '$1\\$2')
    .replace(/^(\s*\d+)([.)])(?=\s|$)/gm, '$1\\$2');
}

/** Removes the most common Discord formatting for apps that show plain text. */
export function stripMarkdown(text: string): string {
  return text
    .replace(/!?\[([^\]\n]*)\]\([^)\s]*\)/g, '$1')
    .replace(/^(?:#{1,3}|-#|>{1,3}|[-*]) +/gm, '')
    .replace(/(\*{1,3}|_{2}|~~|\|\||`{1,3})(\S(?:.*?\S)?)\1/g, '$2');
}
