import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import pkg from 'linkylib/package.json' with { type: 'json' };

const require = createRequire(import.meta.url);
for (const [name, member] of [
  ['linkylib', 'preview'],
  ['linkylib/check', 'checkHtml'],
  ['linkylib/share', 'share'],
  ['linkylib/react', 'LinkPreview'],
  ['linkylib/next', 'toNextMetadata'],
]) {
  const esm = await import(name);
  assert.equal(typeof esm[member], 'function');
  assert.equal(require(name)[member], esm[member]);
}
assert.equal(
  execFileSync(process.execPath, [pkg.bin.linkylib, '--version'], { encoding: 'utf8' }).trim(),
  pkg.version,
);
console.log(`Public entry points and CLI load on Node ${process.version}`);
