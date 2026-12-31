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
  const cjs = require(name);
  const esm = await import(name);
  assert.equal(typeof esm[member], 'function');
  assert.match(require.resolve(name).replaceAll('\\', '/'), /\/dist\/cjs\/[^/]+\.js$/);
  assert.deepEqual(Object.keys(cjs).sort(), Object.keys(esm).sort());
  for (const key of Object.keys(esm)) assert.equal(cjs[key], esm[key], `${name}.${key}`);
}
assert.equal(
  execFileSync(process.execPath, [pkg.bin.linkylib, '--version'], { encoding: 'utf8' }).trim(),
  pkg.version,
);
console.log(`Public entry points and CLI load on Node ${process.version}`);
