import * as fc from 'fast-check';
import { Parser } from 'htmlparser2';
import { expect, test } from 'vitest';
import { validateCard } from '../../src/discord/validate.ts';
import { preview } from '../../src/index.ts';
import { byteLength } from '../../src/text.ts';
import { match, RUNS } from './match.ts';

function parse(html: string) {
  const elements: { name: string; attributes: Record<string, string>; text: string }[] = [];
  let outside = '';
  const parser = new Parser({
    onopentag: (name, attributes) => {
      elements.push({ name, attributes, text: '' });
    },
    ontext: (text) => {
      const last = elements.at(-1);
      if (last?.name === 'script') last.text += text;
      else outside += text;
    },
    oncomment: () => {
      outside += 'comment';
    },
  });
  parser.end(html);
  return { elements, outside: outside.trim() };
}

test('every card is valid and every tag holds exactly its own value (NFR-007, NFR-008)', () => {
  let cards = 0;
  fc.assert(
    fc.property(match, (input) => {
      const output = preview(input);
      if (output.card) {
        cards += 1;
        expect(validateCard(output.card)).toEqual([]);
        expect(output.cardBytes).toBeLessThanOrEqual(3_000);
      }
      const { elements, outside } = parse(output.html);
      expect(outside).toBe('');
      expect(elements.map(({ name }) => name)).toEqual(output.tags.map(({ tag }) => tag));
      for (const [index, tag] of output.tags.entries()) {
        expect(elements[index]?.attributes).toEqual(tag.attributes);
        expect(Object.values(tag.attributes)).not.toContain('');
        if (tag.tag === 'script') {
          const written = elements[index]?.text ?? '';
          expect(byteLength(written)).toBe(output.cardBytes);
          expect(JSON.parse(written)).toEqual(output.card);
        }
      }
    }),
    RUNS,
  );
  expect(cards).toBeGreaterThan(RUNS.numRuns / 2);
});
