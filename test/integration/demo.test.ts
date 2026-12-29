import { execFile } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { promisify } from 'node:util';
import { expect, test } from 'vitest';
import { examples } from '../../demo/pages.ts';
import type { CheckReport } from '../../src/check/index.ts';

const exec = promisify(execFile);

test('build, serve and check all static demos under a project subpath (FR-030, FR-044)', async () => {
  const folder = mkdtempSync(join(tmpdir(), 'linkylib-demo-'));
  const files = new Map<string, Buffer>();
  const server = createServer((request, response) => {
    const path = request.url ?? '';
    const file = files.get(path);
    if (!file) return response.writeHead(404).end();
    response.writeHead(200, { 'content-type': path.endsWith('.jpg') ? 'image/jpeg' : 'text/html' }).end(file);
  });
  try {
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/project/`;
    const env = { ...process.env, DEMO_BASE_URL: base, DEMO_OUTPUT_URL: `${pathToFileURL(folder).href}/` };
    await exec(process.execPath, ['demo/build.mjs'], { env });
    const index = readFileSync(join(folder, 'index.html'), 'utf8');
    files.set('/project/match.jpg', readFileSync(join(folder, 'match.jpg')));
    const kinds = ['match', ...examples(base).map(({ kind }) => kind)];
    for (const kind of kinds) {
      expect(index).toContain(`href="${kind}/"`);
      const url = `${base}${kind}/`;
      const page = readFileSync(join(folder, kind, 'index.html'));
      expect(page.toString()).toContain(`property="og:url" content="${url}"`);
      files.set(`/project/${kind}/`, page);
      const { stdout, stderr } = await exec(process.execPath, [
        'dist/cli.js',
        'check',
        url,
        '--strict',
        '--json',
      ]);
      expect(stderr).toBe('');
      const report: CheckReport = JSON.parse(stdout);
      expect(report.seen).toMatchObject({ card: true, image: `${base}match.jpg` });
      for (const app of ['discord', 'whatsapp', 'imessage', 'slack', 'linkedin', 'facebook'] as const) {
        expect(report.platforms[app].state, `${kind} ${app}`).toBe('ok');
      }
    }
  } finally {
    server.close();
    server.closeAllConnections();
    rmSync(folder, { recursive: true, force: true });
  }
});
