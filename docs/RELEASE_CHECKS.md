# Release checks

The [requirements](SRS.md#18-apportioning-of-requirements) distinguish the public match pilot from production. This checkout describes a release candidate. A green local test run covers only part of the release criteria.

## What to verify in a clean checkout

Start on the Node version in `.nvmrc` with the lockfile. Run `npm ci` on an authorized build runner. Run the type check **before** any build to catch accidental imports from previous output.

| Check | Evidence to retain |
|---|---|
| `npm run typecheck`, `npm run lint`, `npm run format:check` | Clean exits, unchanged lockfile |
| `npm test -- --coverage` | Unit, generated and integration results. Check branch coverage for core, encoders and checker individually and the 60 s suite budget. CLI process tests use the built command |
| `node test/portable.mjs` and `node test/node.mjs` | Golden files, import and require for each JS entry point, CLI version. Use `--experimental-strip-types` for the portable fixture on Node 22.12 |
| `npm run check:package` | Fresh npm archive, executable entry, exports, schema, external TypeScript consumer, licences, strict publint and ESM type resolution. Inspect excluded Node 10 and Node 16 CommonJS diagnostics separately |
| `npm run check:budgets` on Node 24 Linux | Warm 1,000 calls, measure 10,000 full match previews, p95 ≤ 2 ms. Minified gzip with imports ≤ 12,000 bytes core and ≤ 2,000 bytes share |
| `npm run rules:drift` | Every source readable, wording present, every comparison within 90 days. Review changes manually before updating verification dates |

## Framework and browser checks

Run `npm run build` at the root before these checks. The examples use synthetic public data on loopback.

| Check | What runs |
|---|---|
| `npm run test:next` | Next.js App Router production export, HTTP check without hydration, card and theme colour |
| In `examples/sites`, `npm ci --ignore-scripts` then `npm test` | Astro, SvelteKit and Nuxt production builds and strict HTTP checks |
| In `examples/servers`, `npm ci --ignore-scripts` then `npm test` | Express, Hono and local Cloudflare workerd. All seven kinds over HTTP and nine golden comparisons inside the Worker |
| `bun test/portable.mjs` and `deno run --no-config --no-lock --cached-only --allow-read test/portable.mjs` | Built core compared with nine HTML snapshots |
| `node node_modules/playwright/cli.js install --only-shell chromium` then `npm run test:browser` | Chromium, keyboard, accessible status tree and axe checks with simulated share targets |

## Evidence by feature

- FR-001–023 and FR-025–026 use the API, pages, card, golden and property tests. Preserve both match golden files. Exercise generic previews with and without generated links, including required-URL findings in offline checks. FR-024 is explicitly later than 1.0.
- FR-029, FR-032–040 and IR-003–004 use the render, offline and live loopback fixtures. Check malformed input, HTML and JSON, stdout and stderr, timeouts, media, redirect limits, and exit codes. File input and `checkHtml` have no evidence about network responses.
- FR-030 and FR-044 have a static fixture. The integration test builds all pages at a subpath and runs the strict checker against each. For an authorized public build set `DEMO_BASE_URL` to the final site root. A local pass cannot replace real clients.
- FR-031 has the [mobile guide](guides/mobile-apps.md). FR-041–043 and IR-005 have browser mocks, including cancellation, focus-independent status updates and cleanup. They still need device and assistive-technology tests.

## Evidence from the first candidate

[GitHub prerelease 0.2.0-rc.0](https://github.com/LLRHook/linkylib/releases/tag/v0.2.0-rc.0) points to [fca5cd9](https://github.com/LLRHook/linkylib/commit/fca5cd9975187ac647a8eaffcea7bd59fb967927). The attached package has 24 files, zero runtime dependencies and optional peers for React and Next.js. Its SHA-256 digest is `0aac86e75c60327867d97fe304c9d1021f811752ce885f6454f7f14ff750c9f2`. A fresh install of this GitHub asset passed the CLI, match and generic checks without either peer. It has no npm provenance.

- [Linux CI and Pages](https://github.com/LLRHook/linkylib/actions/runs/52444922396) passed 376 package tests in 41.44 seconds. Branch coverage reached 94.73% overall, 97.30% in the core, 95% in the Discord encoder and 91.51% in the checker. Node 24 measured 0.235 ms p95, 11,066 bytes for core and 1,196 bytes for the share helper.
- The same run checked nine golden files on Node 22.12, 24 and 26, Deno and Bun. The local Workers runtime ran the golden files in the server examples. Node loaded each JavaScript entry with both module systems. The ESM-only type check excludes Node 10 resolution and Node 16 CommonJS diagnostics.
- React SSR, a Next.js production export, six static site checks and four server checks passed. Chromium found zero automated A/AA violations across the demo and share fixtures. Native sharing and clipboard calls were mocked.
- All seven [public examples](https://llrhook.github.io/linkylib/) passed the strict HTTP check. Six platforms had no findings on each page. X, Telegram, Signal and Teams had no confirmed rules. The [manual rule check](https://github.com/LLRHook/linkylib/actions/runs/52444976549) read all 39 source phrases. The scheduled failure notification still needs observation.

## First npm publication

The [initial attempt](https://github.com/LLRHook/linkylib/actions/runs/52446206237) exposed a conflict between a staged version and the same version from CI. npm reserves a staged version. Rejecting the only stage removed the public placeholder, interrupted trusted publishing and triggered npm's [24-hour hold](https://docs.npmjs.com/policies/unpublish/).

Check ownership, existing versions, staging records and publisher permissions before retrying. If [staging](https://docs.npmjs.com/staged-publishing/) is needed for the initial registration, keep the earlier candidate staged while CI publishes a **different** candidate version. Check the built package name, version, `next` tag, tarball integrity and provenance before any staging cleanup. Confirm that the source commit and workflow match and that a fresh install passes `npm audit signatures`. Treat registry publication as pending until those checks pass.

## Release gates

1. **Pilot demonstration and adoption.** Record the owner's observations of title, text and image in Discord, WhatsApp, Messages and Slack, including the Discord card. Check that each of the seven examples is publicly reachable at the candidate revision. Confirm use by a site outside the owner's projects within 90 days of 0.1 or reconsider 1.0. Record the pilot start date explicitly.
2. **Integration and portability.** Record the checks above against the exact release commit. Confirm the supported runtime matrix in CI and review Node 10 and Node 16 CJS diagnostics separately. The Node support floor is 22.12.
3. **People and accessibility.** NFR-005 needs three new developers to complete the README exercise within ten minutes each. NFR-006 needs zero axe violations, keyboard-only use and a screen-reader check of copy feedback. Verify the native menu, cancellation and clipboard behavior on real devices using public test data.
4. **Release and maintenance.** Review Linux CI duration and budgets, optional peers, bundled licences, weekly rule results and the archive. The Pages workflow requires the reusable checks. The scheduled rules job opens one review issue on failure. The manual candidate workflow runs only from main and requires npm trust for `LLRHook/linkylib` and `publish.yml`. Confirm the package, `next` tag, provenance and tarball integrity on the registry after publishing.
5. **Contract review.** Review `PreviewInput` narrowing, card options, platform keys and issue code additions with consumers. Confirm generated URLs, label defaults and schema coverage against [the contracts](DATA_CONTRACTS.md). The generic opt-out can remove required metadata and never guarantees how an app treats the original link. Version 1.0 starts the compatibility policy. Record the version and release decision separately.
