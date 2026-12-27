// Compares the built core with the golden files on whichever runtime runs this file:
//   node test/portable.mjs · deno run --allow-read test/portable.mjs · bun test/portable.mjs
import { readFileSync } from 'node:fs';
import { preview } from '../dist/index.js';
import { FULL, SITE, SOLO } from './samples.ts';

const golden = (name) => readFileSync(new URL(`golden/${name}`, import.meta.url), 'utf8');
for (const [name, actual] of [
  ['match-solo.html', preview(SOLO, SITE).html],
  ['match-full.html', preview(FULL).html],
]) {
  if (actual.trimEnd() !== golden(name).trimEnd()) throw new Error(`${name} differs on this runtime`);
}
console.log('Golden files match.');
