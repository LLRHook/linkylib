// Exercise the actual archive outside the checkout, without installing it or contacting a registry.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import pkg from '../package.json' with { type: 'json' };

const folder = mkdtempSync(join(tmpdir(), 'linkylib-pack-'));
const cwd = join(folder, 'package');
try {
  const json = execFileSync(
    process.execPath,
    [process.env.npm_execpath, 'pack', '--json', '--pack-destination', folder],
    { encoding: 'utf8' },
  );
  // npm 11 prints an array, npm 12 keys the same records by package name.
  const [pack] = Object.values(JSON.parse(json));
  assert.equal(pack.id, `${pkg.name}@${pkg.version}`);
  const files = new Set(pack.files.map(({ path }) => path));
  for (const name of [
    'LICENSE',
    'README.md',
    'THIRD-PARTY-LICENSES.md',
    'preview.schema.json',
    pkg.bin.linkylib,
  ]) {
    assert(files.has(name), `Missing ${name}`);
  }
  for (const entry of Object.values(pkg.exports)) {
    for (const path of typeof entry === 'string' ? [entry] : Object.values(entry)) {
      assert(files.has(path.slice(2)), `Missing export ${path}`);
    }
  }
  execFileSync('tar', ['-xzf', join(folder, pack.filename), '-C', folder]);
  assert.match(readFileSync(join(cwd, pkg.bin.linkylib), 'utf8'), /^#!\/usr\/bin\/env node\n/);
  const version = execFileSync(process.execPath, [pkg.bin.linkylib, '--version'], { cwd, encoding: 'utf8' });
  assert.equal(version.trim(), pkg.version);
  copyFileSync(new URL('../test/consumer.mts', import.meta.url), join(cwd, 'consumer.mts'));
  const compiler = fileURLToPath(new URL('../node_modules/typescript/bin/tsc', import.meta.url));
  execFileSync(
    process.execPath,
    [compiler, '--strict', '--noEmit', '--module', 'NodeNext', '--target', 'ES2023', 'consumer.mts'],
    { cwd, stdio: 'inherit' },
  );
  execFileSync(process.execPath, ['consumer.mts'], { cwd, stdio: 'inherit' });
  console.log(
    `${pack.id}: ${pack.entryCount} files, ${pack.size} bytes packed, ${pack.unpackedSize} unpacked`,
  );
} finally {
  rmSync(folder, { recursive: true, force: true });
}
