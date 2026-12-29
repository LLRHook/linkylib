import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);
const serversDir = fileURLToPath(new URL('..', import.meta.url));

/** The six platforms checked by linkylib with confirmed rules. */
export const KNOWN_OK_APPS = ['discord', 'whatsapp', 'imessage', 'slack', 'linkedin', 'facebook'];
export const UNCHECKED_APPS = ['x', 'telegram', 'signal', 'teams'];

/** Runs the built linkylib CLI in strict JSON mode over loopback HTTP and verifies all six app states. */
export async function checkStrictUrl(url, expectedImageUrl) {
  const { stdout, stderr } = await execFileAsync(
    process.execPath,
    ['../../dist/cli.js', 'check', url, '--strict', '--json'],
    { cwd: serversDir },
  );

  assert.equal(stderr, '', `unexpected stderr for ${url}`);
  const report = JSON.parse(stdout);
  assert.deepEqual(report.findings, [], `expected no findings for ${url}`);
  assert.equal(report.seen?.card, true, `expected Discord card for ${url}`);
  assert.equal(report.seen?.image, expectedImageUrl, `unexpected image for ${url}`);

  for (const app of KNOWN_OK_APPS) {
    assert.equal(report.platforms?.[app]?.state, 'ok', `${url}: expected ${app} to be ok`);
  }
  for (const app of UNCHECKED_APPS) {
    assert.equal(report.platforms?.[app]?.state, 'notChecked', `${url}: expected ${app} to be notChecked`);
  }

  return report;
}
