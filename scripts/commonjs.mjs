// Node 22.12+ can require synchronous ESM. Keep one instance of each public
// export, including PreviewError, even in apps that use both module systems.
import { copyFileSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { basename } from 'node:path';
import pkg from '../package.json' with { type: 'json' };

const root = new URL('../', import.meta.url);
const dist = new URL('dist/', root);
const cjs = new URL('cjs/', dist);
mkdirSync(cjs, { recursive: true });
writeFileSync(new URL('package.json', cjs), '{"type":"commonjs"}\n');
// Copy the complete declaration graph. Re-exporting ESM from a CommonJS
// declaration breaks consumers that compile with TypeScript's Node16 mode.
for (const file of readdirSync(dist).filter((name) => name.endsWith('.d.ts'))) {
  copyFileSync(new URL(file, dist), new URL(file, cjs));
}
for (const entry of Object.values(pkg.exports)) {
  if (typeof entry === 'string') continue;
  const target = JSON.stringify(`../${basename(entry.import.default)}`);
  writeFileSync(new URL(entry.require.default, root), `module.exports = require(${target});\n`);
}
