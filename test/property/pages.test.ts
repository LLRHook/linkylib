import { type ComponentEmbedPayload, fromPayload, toComponentEmbed } from 'discord-component-embed';
import * as fc from 'fast-check';
import { expect, test } from 'vitest';
import { examples } from '../../demo/pages.ts';
import { validateCard } from '../../src/discord/validate.ts';
import { preview, toHtml } from '../../src/index.ts';
import { RUNS } from './match.ts';

const text = fc.oneof(
  fc.string({ unit: 'grapheme', maxLength: 80 }),
  fc.constantFrom('</script>', '🎈', 'a'.repeat(3100)),
);

test.each(examples('https://park.example/'))('generated $kind cards pass both validators', (page) => {
  let checked = 0;
  fc.assert(
    fc.property(text, text, fc.boolean(), (title, description, link) => {
      const input = {
        ...page,
        title: title || page.title,
        description,
        ...(page.kind === 'generic' ? { link } : {}),
      };
      const output = preview(input);
      if (!output.card) return;
      checked++;
      if (validateCard(output.card).length || !output.cardBytes || output.cardBytes > 3000) return false;
      if (toHtml(output.tags) !== output.html || output.html.split('</script>').length !== 2) return false;
      toComponentEmbed(fromPayload(output.card as unknown as ComponentEmbedPayload));
    }),
    RUNS,
  );
  expect(checked).toBeGreaterThan(RUNS.numRuns / 2);
});
