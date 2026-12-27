// Lists every package bundled into dist/ with its licence text.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const names = new Set();
for (const file of readdirSync(new URL('dist/', root)).filter((name) => name.endsWith('.js'))) {
  const code = readFileSync(new URL(`dist/${file}`, root), 'utf8');
  for (const [, name] of code.matchAll(/^\/\/ (?:#region )?node_modules\/((?:@[^/\s]+\/)?[^/\s]+)/gm))
    names.add(name);
}

if (!names.has('htmlparser2'))
  throw new Error('No bundled packages found: did the bundler change its comments?');

let text = '# Third-party licences\n\nThese packages are bundled into the `linkylib` command.\n';
for (const name of [...names].sort()) {
  const dir = new URL(`node_modules/${name}/`, root);
  const { version, license } = JSON.parse(readFileSync(new URL('package.json', dir), 'utf8'));
  const file = readdirSync(dir).find((entry) => /^licen[cs]e/i.test(entry));
  if (!file) throw new Error(`${name} has no licence file`);
  text += `\n## ${name} ${version} (${license})\n\n${readFileSync(new URL(file, dir), 'utf8').replace(/\r\n/g, '\n').trim()}\n`;
}
writeFileSync(new URL('THIRD-PARTY-LICENSES.md', root), text);
console.log(`Licences: ${names.size} bundled packages`);
