// Serves demo/dist on this computer only.
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';

const PORT = Number(process.env.PORT ?? 4173);
const file = (path) => readFileSync(new URL(`dist/${path}`, import.meta.url));
const HTML = 'text/html; charset=utf-8';
const pages = {
  '/': [HTML, file('index.html')],
  '/match/': [HTML, file('match/index.html')],
  '/match.jpg': ['image/jpeg', file('match.jpg')],
};

createServer((request, response) => {
  const found = pages[new URL(request.url ?? '/', 'http://localhost').pathname];
  if (!found) return response.writeHead(404, { 'content-type': 'text/plain' }).end('Not found');
  response.writeHead(200, { 'content-type': found[0] }).end(found[1]);
}).listen(PORT, '127.0.0.1', () => console.log(`http://localhost:${PORT}/match/`));
