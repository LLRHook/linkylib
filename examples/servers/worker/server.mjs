import { Miniflare } from 'miniflare';
import { bundleWorker } from './bundle.mjs';

const host = process.env.HOST ?? '127.0.0.1';
const port = Number(process.env.PORT ?? 8787);

const script = await bundleWorker(new URL('./app.mjs', import.meta.url));
const mf = new Miniflare({
  host,
  port,
  enableDevRegistry: false,
  workers: [
    {
      config: {
        name: 'linkylib-worker-example',
        compatibilityDate: '2026-12-01',
        manifest: {
          mainModule: 'index.mjs',
          modules: {
            'index.mjs': { type: 'esm', contents: script },
          },
        },
        ...(process.env.BASE_URL ? { env: { BASE_URL: { type: 'text', value: process.env.BASE_URL } } } : {}),
      },
    },
  ],
});

const url = await mf.ready;
console.log(`Cloudflare Worker (Miniflare/workerd) listening at ${url.href}`);

const stop = async () => {
  await mf.dispose();
  process.exit(0);
};

process.on('SIGINT', stop);
process.on('SIGTERM', stop);
