import { type ComponentEmbedPayload, fromPayload, toComponentEmbed } from 'discord-component-embed';
import * as fc from 'fast-check';
import { test } from 'vitest';
import { preview } from '../../src/index.ts';
import { match, RUNS } from './match.ts';

test('discord-component-embed accepts the same cards (ADR-003)', () => {
  fc.assert(
    fc.property(match, (input) => {
      const { card } = preview(input);
      if (card) toComponentEmbed(fromPayload(card as unknown as ComponentEmbedPayload));
    }),
    RUNS,
  );
});
