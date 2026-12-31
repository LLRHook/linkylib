import { spawnSync } from 'node:child_process';
import { expect, test, vi } from 'vitest';
import { reviewRules } from '../../scripts/review-rules.ts';
import { RULES } from '../../src/rules.ts';

const title = 'Review link preview platform rules';
const run = 'https://github.com/example/repo/actions/runs/42';
const fullPage = Array.from({ length: 100 }, (_, i) => ({ title: `${title} ${i}` }));
const flags = process.versions.node.startsWith('22.') ? ['--experimental-strip-types'] : [];

test.each([
  [200, 1, 'changed'],
  [503, 2, 'unread'],
] as const)('a source returning HTTP %i fails the rule job with exit %i', (status, code, reason) => {
  const reviewed = Math.max(...Object.values(RULES).map(({ verifiedOn }) => Date.parse(verifiedOn)));
  const mock = `
    Date.now = () => ${reviewed};
    globalThis.fetch = async () => new Response('unrelated content', { status: ${status} });
    await import('./scripts/rules-drift.mjs');
  `;
  const result = spawnSync(process.execPath, [...flags, '--input-type=module', '--eval', mock], {
    encoding: 'utf8',
  });
  expect(result.status, result.stderr).toBe(code);
  expect(result.stdout).toContain(`${reason} `);
});

test('a manual check cannot create a review issue', () => {
  const result = spawnSync(process.execPath, [...flags, 'scripts/review-rules.ts'], {
    encoding: 'utf8',
    env: { NODE_ENV: 'test', GITHUB_EVENT_NAME: 'workflow_dispatch', RUN_URL: run, PATH: '' },
  });
  expect(result.status).toBe(1);
  expect(result.stderr).toContain('Expected a scheduled rule review');
});

test('a second scheduled failure reuses the first issue', () => {
  const open: { title: string }[] = [];
  const gh = vi.fn((args: string[]) => {
    if (args[0] === 'api') return JSON.stringify(open);
    expect(args.slice(0, 5)).toEqual(['issue', 'create', '--title', title, '--body']);
    expect(args[5]).toContain(`[weekly check](${run})`);
    open.push({ title });
    return 'created';
  });
  expect(reviewRules(run, gh)).toBe('created');
  reviewRules(run, gh);
  expect(open).toEqual([{ title }]);
  expect(gh).toHaveBeenCalledTimes(3);
});

test('an exact open issue on a later page prevents duplicate creation', () => {
  const gh = vi
    .fn<(args: string[]) => string>()
    .mockReturnValueOnce(JSON.stringify(fullPage))
    .mockReturnValueOnce(JSON.stringify([{ title }]));
  reviewRules(run, gh);
  expect(gh.mock.calls).toEqual([
    [['api', 'repos/{owner}/{repo}/issues?state=open&per_page=100&page=1']],
    [['api', 'repos/{owner}/{repo}/issues?state=open&per_page=100&page=2']],
  ]);
});

test('matching PRs and similar issue titles do not suppress a review', () => {
  const gh = vi
    .fn<(args: string[]) => string>()
    .mockReturnValueOnce(JSON.stringify([{ title, pull_request: {} }, { title: `${title} draft` }]))
    .mockReturnValueOnce('created');
  expect(reviewRules(run, gh)).toBe('created');
});

test.each(['', '{}', '[{}]', 'null'])('invalid listing %j stops without creating', (data) => {
  const gh = vi.fn(() => data);
  expect(() => reviewRules(run, gh)).toThrow();
  expect(gh).toHaveBeenCalledTimes(1);
});

test('a failed lookup never creates a duplicate', () => {
  const gh = vi.fn(() => {
    throw new Error('API unavailable');
  });
  expect(() => reviewRules(run, gh)).toThrow('API unavailable');
  expect(gh).toHaveBeenCalledTimes(1);
});
