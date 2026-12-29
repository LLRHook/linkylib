# Server & Worker examples

Runnable server and edge-runtime examples for `linkylib` (Express, Hono, and Cloudflare Workers via local Miniflare/`workerd`), tested end-to-end against the built CLI (`node ../../dist/cli.js check --strict --json`) and the 9 core golden fixtures.

All data is synthetic and uses the local `../../demo/match.jpg` fixture (1200×630 JPEG). No Cloudflare account, credentials, or deployments are required.

## Prerequisites

- Node.js 24 (`>=24`)
- Root package built (`npm run build` at repository root so `../../dist/` exists)

## CI / local test commands

Run from `examples/servers/`:

```bash
npm ci
npm test
```

Individual suites:

- `npm run test:express` — starts Express 5 on loopback (`127.0.0.1:0`) and checks all 7 rendered routes (`match`, `generic`, `article`, `product`, `event`, `video`, `profile`) with `node ../../dist/cli.js check <url> --strict --json`, asserting zero findings, a Discord card, the served JPEG image, and `ok` for all 6 checked platforms (`discord`, `whatsapp`, `imessage`, `slack`, `linkedin`, `facebook`).
- `npm run test:hono` — starts Hono via `@hono/node-server` on loopback (`127.0.0.1:0`) and runs the same strict CLI checks across all 7 routes.
- `npm run test:worker` — bundles pure ESM Workers in memory with `esbuild` (`platform: 'neutral'`, no `nodejs_compat`) and runs them inside local `workerd` via `miniflare`:
  1. Executes `preview()` for all 9 golden fixtures (`test/portable.mjs` parity) inside `workerd` and verifies exact equality against `../../test/golden/*.html`.
  2. Serves all 7 synthetic HTML routes plus `/match.jpg` over loopback HTTP from `workerd` and verifies every route with `node ../../dist/cli.js check <url> --strict --json`.

## Running the examples interactively

```bash
npm run start:express   # http://127.0.0.1:3001/
npm run start:hono      # http://127.0.0.1:3002/
npm run start:worker    # http://127.0.0.1:8787/
```

Set `PORT`, `HOST`, or `BASE_URL` to override defaults.
