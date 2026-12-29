import type { Issues } from '../issues.ts';
import { type CleanMedia, readMedia } from '../media.ts';
import { LIMITS } from '../rules.ts';
import { line } from '../text.ts';
import type { Preset, Row } from './content.ts';

const RESULTS: Record<string, string> = { win: 'Win', loss: 'Loss', draw: 'Draw' };

interface Side {
  name: string;
  score: string;
  result: string;
  avatar?: CleanMedia;
}

const objects = (value: unknown): Record<string, unknown>[] =>
  Array.isArray(value) ? value.filter((item) => item !== null && typeof item === 'object') : [];

function limited<T>(items: T[], max: number, field: string, issues: Issues): T[] {
  if (items.length > max) {
    issues.add(
      'warning',
      'value.dropped',
      field,
      `Only the first ${max} ${field} are used.`,
      `Send at most ${max}.`,
      { measured: String(items.length), limit: String(max) },
    );
  }
  return items.slice(0, max);
}

function readSides(value: unknown, issues: Issues, labels: Record<string, string>): Side[] {
  const participants: unknown[] = Array.isArray(value) ? value : [];
  const sides: Side[] = [];
  for (const [index, item] of limited(participants, LIMITS.participants, 'participants', issues).entries()) {
    const side = (item ?? {}) as Record<string, unknown>;
    const name = line(side.name);
    const field = `participants[${index}]`;
    if (!name) {
      issues.add(
        'warning',
        'value.dropped',
        `${field}.name`,
        'A participant has no name.',
        'Name every participant.',
      );
      continue;
    }
    const result =
      typeof side.result === 'string' && Object.hasOwn(RESULTS, side.result)
        ? (labels[side.result] ?? RESULTS[side.result])
        : undefined;
    if (side.result !== undefined && !result) {
      issues.add(
        'warning',
        'value.dropped',
        `${field}.result`,
        'Unknown participant result.',
        'Use win, loss or draw.',
      );
    }
    const avatar = participants.length === 1 ? readMedia(side.avatar, `${field}.avatar`, issues) : undefined;
    sides.push({ name, score: line(side.score), result: result ?? '', ...(avatar ? { avatar } : {}) });
  }
  // A dropped opponent must never change the result into a solo score.
  return sides.length === Math.min(participants.length, LIMITS.participants) ? sides : [];
}

function builtTitle(sides: Side[], count: number, players: string): string {
  const [first, second] = sides;
  if (!first) return '';
  if (!second) return first.score ? `${first.name}: ${first.score}` : first.name;
  if (sides.length > 2) return `${[first.name, first.score].filter(Boolean).join(' ')} · ${count} ${players}`;
  return first.score && second.score
    ? `${first.name} ${first.score}–${second.score} ${second.name}`
    : `${first.name} – ${second.name}`;
}

/** The day as written in the timestamp, so that it does not depend on the server's time zone. */
export function readDay(value: unknown, field: string, locale: string, issues: Issues): string {
  if (value === undefined || value === null) return '';
  const day =
    /^(\d{4}-\d{2}-\d{2})T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d+)?)?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/i.exec(
      line(value),
    );
  const time = day ? Date.parse(`${day[1]}T00:00:00Z`) : Number.NaN;
  if (Number.isNaN(time) || new Date(time).toISOString().slice(0, 10) !== day?.[1]) {
    issues.add(
      'warning',
      'value.dropped',
      field,
      `${field} is not a date that can be read, so it is left out.`,
      'Write it like 2026-12-20T18:00:00-05:00.',
    );
    return '';
  }
  return new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'UTC' }).format(time);
}

export const MATCH_FIELDS: readonly string[] = ['participants', 'status', 'stats', 'competition', 'playedAt'];

export function matchPreset(
  input: Record<string, unknown>,
  locale: string,
  issues: Issues,
  labels: Record<string, string>,
): Preset {
  const sides = readSides(input.participants, issues, labels);
  const stats: Row[] = limited(objects(input.stats), LIMITS.stats, 'stats', issues)
    .map((stat) => ({ label: line(stat.label), value: line(stat.value) }))
    .filter((stat) => stat.label && stat.value);
  const only = sides.length === 1 ? sides[0] : undefined;
  const status = line(input.status) || only?.result || '';
  const showScores =
    sides.some((side) => side.score || side.result) &&
    (line(input.title) || (sides.length === 2 && sides.some((side) => !side.score)));
  const table: Row[] =
    sides.length > 2 || showScores
      ? sides.map((side) => ({
          label: side.name,
          value: [side.score, side.result].filter(Boolean).join(' · '),
        }))
      : [];
  return {
    label: labels.match ?? 'Match result',
    ogType: 'website',
    title:
      line(input.title) ||
      builtTitle(
        sides,
        Array.isArray(input.participants) ? input.participants.length : 0,
        labels.players ?? 'players',
      ),
    summary: [status, ...stats.slice(0, 2).map((stat) => `${stat.label} ${stat.value}`)].filter(Boolean),
    rows: [...table, ...stats],
    footer: [status, line(input.competition), readDay(input.playedAt, 'playedAt', locale, issues)].filter(
      Boolean,
    ),
    ...(only?.avatar ? { avatar: only.avatar } : {}),
  };
}
