# linkylib

Describe a public page once. Generate Open Graph and Twitter tags, a Discord component embed and a list of problems to fix. The generator runs at build time or on your server without network access.

**Release candidate 0.2.0-rc.0** — The [original pilot](https://github.com/LLRHook/linkylib/tree/a33901cf4bf83129537abb36afbbdd3a47804696) covers matches. This candidate adds the page types, adapters and commands below. See the [demo](https://llrhook.github.io/linkylib/) and [release checklist](https://github.com/LLRHook/linkylib/blob/main/docs/RELEASE_CHECKS.md) for the remaining 1.0 criteria.

## Try a page

Use Node 24 or 26 for development. From this checkout, run `npm ci` with the lockfile, then `npm run build`. Run the following as a module in the project root, for example in `example.mjs` with `node example.mjs`. The built library targets Node 22.12 and up.

```js
import { preview } from 'linkylib';

const { html, issues } = preview({
  kind: 'generic',
  url: 'https://park.example/visit/',
  title: 'Visit Harbor Park',
  description: 'Opening hours, directions and accessible entrances.',
  image: { url: 'https://park.example/pitch.jpg', width: 1200, height: 630, alt: 'The pitch from above' },
});
console.log(html);
```

Replace the sample addresses with public pages and files. Put `html` early in the **initial HTML head** and avoid duplicate metadata from your framework. A client-side effect runs too late for crawlers. Aim for a 1200 × 630 JPEG under 600 KB with meaningful alt text. Your site must serve the picture itself.

For a working example with an image, run `npm run demo` after the build. In another terminal run `node dist/cli.js check http://localhost:4173/generic/ --strict`. The local server also has a page for each preset.

## Choose a kind

Every input has a `kind` and an absolute HTTP(S) `url`. A `title` is required except on matches. Descriptions fall back to page details, then site name, then host.

| Kind | Fields and example values |
|---|---|
| `generic` | Use your own title and description for any public page. `link` defaults to true |
| `match` | 1–10 `participants` with a name, optional score as text, result and avatar. Optional `status`, `competition`, `playedAt` and up to 12 `stats` with label and value |
| `article` | `author`, `section`, `publishedAt`, `updatedAt`, `readingMinutes` |
| `product` | `price: { amount: '49.90', currency: 'EUR' }`, `previousPrice`, `availability`, `rating`, `brand` |
| `event` | Required `startsAt` with offset and `timeZone` such as `Europe/Dublin`. Optional `endsAt`, `venue`, `online`, `status`, `price` |
| `video` | Poster `image`, direct video `file`, `durationSeconds`, `views` |
| `profile` | `handle`, `avatar`, up to four `counts` with label and value |

### Site defaults and compatibility

```js
import { createLinky } from 'linkylib';

const site = createLinky({ siteName: 'Sunday Dimes', accentColor: '#F59E0B', locale: 'en-US' });
const result = site.preview({
  kind: 'match', url: 'https://dimes.example/r/8412',
  participants: [{ name: 'Maya Chen', score: '112.4' }],
  image: { url: 'https://dimes.example/r/8412.png', width: 1200, height: 630, alt: 'Result card' },
});
```

Existing match calls still work. In TypeScript, `PreviewInput` is now a union. Use `MatchInput` for match-only code, or check `input.kind === 'match'` before accessing `participants`. The `card` option now also accepts a parts object. Consumers with exhaustive platform switches should handle `signal` and `teams`.

- `preview(input, defaults?)` and `createLinky(defaults).preview(input)` return `html`, `tags`, `issues` and, when available, `card` and `cardBytes`. Use `toHtml(tags)` to serialize the structured tags.
- Set `siteName`, `image`, `locale`, `accentColor`, `labels` and `card` on the site or override them per page. For example, `labels: { soldOut: 'Ausverkauft' }` changes a product label. Page URLs lose fragments and common tracking parameters. Add names or suffix wildcards with `trackingParams: ['ref', 'campaign_*']`.
- `card: false` omits the embed. Select the sections and their order with `card: { parts: ['header', 'title', 'text', 'details', 'media', 'actions', 'footer'] }`. Supply up to nine extra `images` and five `actions` with `label` and `url`. Only use `descriptionFormat: 'markdown'` for text whose formatting and links you trust.
- Inspect each issue's `level`, `code`, `subject`, `message` and `fix`. An unusable title or URL gives empty HTML. If only the card fails, standard tags can still be available. With `strict: true`, an error throws `PreviewError` with `code` and `issue`. Invalid defaults fail at setup. Warnings still return normally.

### Generic pages without generated links

```js
import { createLinky } from 'linkylib';

const viewer = createLinky({ siteName: 'Shared viewer', accentColor: '#328983', locale: 'en-US', canonical: false });
const result = viewer.preview({
  kind: 'generic', url: 'https://viewer.example/', title: 'A bill to split',
  description: 'Open the receipt and see your share. No account needed.',
  image: { url: 'https://viewer.example/share/bill.png', width: 1200, height: 630, alt: 'A shared receipt with a check mark' },
  link: false,
});
```

`canonical: false` alone omits the canonical tag. On a generic page, `link: false` also omits `og:url` and the Discord page link. It drops action buttons with a warning. Image addresses and your text remain visible. Missing `og:url` still triggers the WhatsApp and LinkedIn rules.

**Use public data only.** This option cannot control where an app sends a tap or hide the originally shared URL from crawlers. Never supply private identifiers, bearer links or personal details as preview data. Only use public test URLs with the checker.

## React 19 and Next.js 16

The adapters are optional. The main entry has no framework imports. For a server-rendered React document, put `<LinkPreview output={result} />` from `linkylib/react` inside `<head>`. Pass the full result of `preview()`.

For a Next.js App Router page, compute the same result on the server. Export metadata and viewport separately and render the JSON card once.

```jsx
import { DiscordCardScript, toNextMetadata, toNextViewport } from 'linkylib/next';

export function generateMetadata() {
  return toNextMetadata(result);
}
export const viewport = toNextViewport(result);

export default function Page() {
  return <main><h1>Visit Harbor Park</h1><DiscordCardScript output={result} /></main>;
}
```

See the [complete Next page](https://github.com/LLRHook/linkylib/blob/main/examples/next/app/page.jsx) for the input and imports. Check the final HTML if a parent layout, streaming or a metadata file also provides tags. Astro, SvelteKit, Nuxt, Express, Hono and Cloudflare Workers have [runnable examples](https://github.com/LLRHook/linkylib/tree/main/examples).

## Check server HTML

```sh
node dist/cli.js check https://llrhook.github.io/linkylib/match/ --strict --json
node dist/cli.js check page.html --url https://park.example/visit/
node dist/cli.js check - --url https://park.example/visit/ --json < page.html
```

A live check fetches the page, linked Discord card and referenced preview media, including redirects. Use it only on trusted targets. Keep it out of public URL submission endpoints. The checker checks video availability and MIME type, without testing playback. File and stdin checks read UTF-8 up to 5 MB and make no requests.

```js
import { checkHtml } from 'linkylib/check';

const report = checkHtml(html, { url: 'https://park.example/visit/' });
console.log(report.platforms, report.findings);
```

`--json` prints one `CheckReport` when a check completes. Exit 0 means no errors, 1 means an error or a warning under `--strict`, and 2 means the check could not run. Inspect `notChecked` separately. Offline checks lack network measurements. X, Telegram, Signal and Teams have no confirmed rules in this version. A pass predicts published limits only. Real app rendering and caching can differ.

## Generate from another language

```sh
node dist/cli.js render < input.json
node dist/cli.js render --defaults site.json --tags < input.json
```

Send one UTF-8 JSON object matching `linkylib/schema` (JSON Schema 2020-12). Use its `$defs.SiteDefaults` for the optional defaults file. The schema checks structure. Content checks run in the generator. Standard output holds HTML or the JSON tag array, and issues go to standard error. Exit codes are 0 for output written, 1 for no usable output or a strict error, and 2 for invalid arguments, unreadable input, JSON or schema errors.

## Share from a web page

```js
import { attachShare } from 'linkylib/share';

const disconnect = attachShare(document.querySelector('#share'), { url: 'https://park.example/visit/' });
```

Use a native button with an accessible name. Call `disconnect()` on cleanup. For custom UI call `share(options)` directly from a click. The result has a cleaned `url` and a status of `shared`, `copied`, `cancelled` or `failed`. Without an explicit URL the helper uses the canonical link or the current page. Prefer an explicit public URL on pages with sensitive query parameters. The helper uses the clipboard when native sharing is unavailable. The button announces copy and failure messages using a status element.

See the [mobile guide](https://github.com/LLRHook/linkylib/blob/main/docs/guides/mobile-apps.md) for native share examples.

## Development and releases

Run `npm test -- --coverage`, `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm run check:package` and `npm run check:budgets`. The package check builds a fresh archive and runs a separate TypeScript consumer against it. Use `npm pack` with scripts enabled to produce a local tarball. A raw source archive lacks built exports. `npm run rules:drift` checks wording on the source pages over the network.

Run `npm run test:next` for the App Router export. Run `npm run test:browser` with Playwright Chromium installed for keyboard and automated accessibility checks. The static demos exercise all seven kinds.

MIT licence. Bundled packages and their licences are in [THIRD-PARTY-LICENSES.md](THIRD-PARTY-LICENSES.md).
