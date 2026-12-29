import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { FULL } from '../samples.ts';

test('the built command checks the same UTF-8 file and stdin offline (FR-038, FR-039)', () => {
  const file = 'test/golden/match-full.html';
  const input = readFileSync(file);
  for (const target of [file, '-']) {
    const result = spawnSync(
      process.execPath,
      ['dist/cli.js', 'check', target, '--url', FULL.url, '--json'],
      { input, encoding: 'utf8' },
    );
    expect(result).toMatchObject({ status: 0, stderr: '' });
    const report = JSON.parse(result.stdout);
    expect(report).toMatchObject({
      url: FULL.url,
      finalUrl: FULL.url,
      findings: [],
      seen: { title: 'Harbor Lions 24–17 Mill City Bears' },
      platforms: { discord: { state: 'notChecked' }, imessage: { state: 'notChecked' } },
    });
    expect(new Date(report.checkedAt).toISOString()).toBe(report.checkedAt);
  }
});

test('the built command emits just a report even on a failed check', () => {
  const result = spawnSync(process.execPath, ['dist/cli.js', 'check', '-', '--url', FULL.url, '--json'], {
    input: '<head></head>',
    encoding: 'utf8',
  });
  expect(result).toMatchObject({ status: 1, stderr: '' });
  expect(JSON.parse(result.stdout).findings).toMatchObject([{ code: 'page.tags' }]);
});
