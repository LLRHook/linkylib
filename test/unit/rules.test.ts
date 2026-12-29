import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { validateCard } from '../../src/discord/validate.ts';
import { ISSUE_CODES, type PlatformRule, RULES } from '../../src/rules.ts';

const src = new URL('../../src/', import.meta.url);

test('codes are stable (NFR-017)', async () => {
  const codes = [...ISSUE_CODES, ...Object.values(RULES).map(({ id }) => id)];
  expect(new Set(codes).size).toBe(codes.length);
  await expect(`${codes.join('\n')}\n`).toMatchFileSnapshot('../golden/codes.txt');
});

test('every rule and code is in the data contracts', () => {
  const contracts = readFileSync(new URL('../docs/DATA_CONTRACTS.md', src), 'utf8');
  const codes = [...ISSUE_CODES, ...Object.values(RULES).map(({ id }) => id)];
  expect(codes.filter((code) => !contracts.includes(`\`${code}\``))).toEqual([]);
});

test('every rule names an official page and the day it was read', () => {
  for (const rule of Object.values(RULES) as PlatformRule[]) {
    expect(rule.source, rule.id).toMatch(/^https:\/\//);
    expect(rule.verifiedOn, rule.id).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  }
});

test('the core uses neither Node, the browser nor the network (NFR-014, NFR-016)', () => {
  const files = readdirSync(src, { recursive: true, encoding: 'utf8' })
    .map((name) => name.replaceAll('\\', '/'))
    .filter((name) => name.endsWith('.ts') && !/^(?:adapters|cli|check|share)\//.test(name));
  expect(files).toContain('core.ts');
  for (const file of files) {
    const code = readFileSync(new URL(file, src), 'utf8');
    expect(code, file).not.toMatch(/from '(?:node:|\.\/c(?:li|heck)\/|[a-z@])/);
    expect(code, file).not.toMatch(
      /\b(?:fetch|XMLHttpRequest|WebSocket|process|Buffer|window|document|console)\b[.(]/,
    );
  }
});

test('the share helper makes no network requests (NFR-016)', () => {
  const code = readFileSync(new URL('share/index.ts', src), 'utf8');
  expect(code).not.toMatch(/from '(?:node:|[a-z@])/);
  expect(code).not.toMatch(/\b(?:fetch|XMLHttpRequest|WebSocket|sendBeacon|EventSource)\b/);
});

describe('Discord card rules', () => {
  const text = { type: 10, content: 'x' };
  const media = { media: { url: 'https://a.example/a.png' } };
  const button = { type: 2, style: 5, label: 'Go', url: 'https://a.example' };
  const ids = (...components: unknown[]) =>
    validateCard({ component: { type: 17, components } }).map(({ rule }) => rule.id);
  const row = (...components: unknown[]) => ({ type: 1, components });

  test('valid parts pass', () => {
    expect(
      ids(
        text,
        { type: 9, components: [text], accessory: { type: 11, ...media } },
        { type: 14, divider: true },
        { type: 12, items: [media] },
        row(button, {
          type: 25,
          groups: [{ components: [{ type: 26, style: 3, label: 'M', url: 'https://a.example' }] }],
        }),
        { type: 24, items: [{ label: 'More', components: [text] }] },
      ),
    ).toEqual([]);
  });

  test.each<[string, unknown]>([
    ['discord.card.types', { type: 3 }],
    ['discord.card.types', 'text'],
    ['discord.card.types', { type: 10, content: ' ' }],
    ['discord.card.types', button],
    ['discord.card.types', { type: 24, items: [{ components: [button] }] }],
    ['discord.card.root', { type: 17, components: [text] }],
    ['discord.card.section', { type: 9, components: [text] }],
    [
      'discord.card.section',
      { type: 9, components: [text, text, text, text], accessory: { type: 11, ...media } },
    ],
    ['discord.card.gallery', { type: 12, items: [] }],
    ['discord.card.gallery', { type: 12, items: Array(11).fill(media) }],
    ['discord.card.media', { type: 12, items: [{ media: { url: 'data:x' } }] }],
    ['discord.card.media', { type: 12, items: [{ media: { url: 'https://a.example/a.svg' } }] }],
    ['discord.card.media', { type: 12, items: [{ ...media, description: 42 }] }],
    ['discord.card.media', { type: 12, items: [{ ...media, description: 'x'.repeat(1_025) }] }],
    ['discord.card.button', row()],
    ['discord.card.button', row(...Array(6).fill(button))],
    ['discord.card.button', row({ ...button, style: 1 })],
    ['discord.card.button', row({ ...button, custom_id: 'x' })],
    ['discord.card.button', row({ ...button, label: 'x'.repeat(81) })],
    ['discord.card.button', row({ ...button, label: '' })],
    ['discord.card.button', row({ ...button, url: `https://a.example/${'x'.repeat(512)}` })],
  ])('%s catches a fault', (id, component) => {
    expect(ids(component)).toEqual([id]);
  });

  test('count, root and colour', () => {
    expect(ids(...Array(39).fill(text))).toEqual([]);
    expect(ids(...Array(40).fill(text))).toEqual(['discord.card.count']);
    expect(ids()).toEqual(['discord.card.root']);
    for (const payload of [null, {}, [], { component: text }]) {
      expect(validateCard(payload).map(({ rule }) => rule.id)).toEqual(['discord.card.root']);
    }
    expect(validateCard({ component: { type: 17, accent_color: -1, components: [text] } })).toHaveLength(1);
  });
});
