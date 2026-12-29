import { serve } from '@hono/node-server';
import { createHonoApp } from './app.mjs';

const host = process.env.HOST ?? '127.0.0.1';
const port = Number(process.env.PORT ?? 3002);

let baseUrl = process.env.BASE_URL ?? `http://${host}:${port}`;
const app = createHonoApp(() => baseUrl);

const server = serve({ fetch: app.fetch, hostname: host, port }, (info) => {
  if (!process.env.BASE_URL) {
    baseUrl = `http://${host}:${info.port}`;
  }
  console.log(`Hono example listening at ${baseUrl}/`);
});

const stop = () => {
  server.close(() => process.exit(0));
  server.closeAllConnections();
};

process.on('SIGINT', stop);
process.on('SIGTERM', stop);
