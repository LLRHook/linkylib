import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [
    sveltekit({
      adapter: adapter(),
      // Becomes `url.origin` while the pages are prerendered.
      paths: { origin: process.env.SITE_URL ?? 'http://localhost:4173' },
    }),
  ],
});
