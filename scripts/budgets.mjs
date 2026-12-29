import assert from 'node:assert/strict';
import { gzipSync } from 'node:zlib';
import { Rolldown } from 'tsdown';
import { preview } from '../dist/index.js';
import { FULL } from '../test/samples.ts';

// Measure each public entry with all of its shared chunks included.
for (const [entry, limit] of [
  ['index', 12_000],
  ['share', 2_000],
]) {
  const bundle = await Rolldown.rolldown({ input: `dist/${entry}.js`, platform: 'neutral' });
  try {
    const { output } = await bundle.generate({ format: 'esm', minify: true });
    assert.equal(output.length, 1);
    assert.deepEqual(output[0].imports, []);
    const size = gzipSync(output[0].code).byteLength;
    console.log(`${entry}: ${size} / ${limit} bytes minified and gzipped`);
    assert(size <= limit, `${entry} exceeds its size budget`);
  } finally {
    await bundle.close();
  }
}
for (let n = 0; n < 1_000; n++) preview(FULL);
const times = Array.from({ length: 10_000 }, () => {
  const start = performance.now();
  preview(FULL);
  return performance.now() - start;
}).sort((a, b) => a - b);
const p95 = times[9499];
console.log(`preview(FULL) p95 on ${process.platform} ${process.version}: ${p95.toFixed(3)} ms / 2 ms`);
assert(p95 <= 2, 'Preview exceeded its time budget');
