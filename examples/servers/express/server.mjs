import { createExpressApp } from './app.mjs';

const host = process.env.HOST ?? '127.0.0.1';
const port = Number(process.env.PORT ?? 3001);

let baseUrl = process.env.BASE_URL ?? `http://${host}:${port}`;
const app = createExpressApp(() => baseUrl);

const server = app.listen(port, host, () => {
  const address = server.address();
  if (address && typeof address === 'object' && !process.env.BASE_URL) {
    baseUrl = `http://${host}:${address.port}`;
  }
  console.log(`Express example listening at ${baseUrl}/`);
});

const stop = () => {
  server.close(() => process.exit(0));
  server.closeAllConnections();
};

process.on('SIGINT', stop);
process.on('SIGTERM', stop);
