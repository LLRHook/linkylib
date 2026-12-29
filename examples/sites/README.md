# Example sites

The same invented article in Astro, SvelteKit and Nuxt, each with previews from the local build of linkylib.

| Site      | Where the tags are written                                                                                                             |
| --------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| Astro     | [`astro/src/pages/index.astro`](astro/src/pages/index.astro)                                                                           |
| SvelteKit | [`sveltekit/src/routes/+page.server.js`](sveltekit/src/routes/+page.server.js) and [`+page.svelte`](sveltekit/src/routes/+page.svelte) |
| Nuxt      | [`nuxt/app/app.vue`](nuxt/app/app.vue)                                                                                                 |

You need Node 24.15 or newer in the 24 line, and a built `dist` in the repository root (`npm run build` there).

```sh
npm ci --ignore-scripts
npm test
```

The test builds the three sites, serves each output on `127.0.0.1` and runs `linkylib check --strict --json` on it. Only the install uses the network.

The runner copies the repository's `demo/match.jpg` into each build. For a standalone build supply your own public `match.jpg` and set `SITE_URL` to the public origin.

These private examples pin overrides for transitive CSS, glob and archive packages. Recheck those pins against the upstream packages and rerun all three builds whenever the frameworks change.
