# linkylib

Describe your page once and get link previews that work in Discord, WhatsApp, iMessage, Slack, Facebook and LinkedIn.

You say what the page is about. linkylib writes the tags for every app, builds a real Discord card (a component embed) and keeps both inside each app's limits. No dependencies, no network access, no server needed.

> Version 0.1 covers match results. Articles, products, events, videos and profiles follow in 1.0.

See the [match demo](https://llrhook.github.io/linkylib/match/): send its address in a chat to see the preview.

## Use it

Needs Node 22.12 or newer.

```js
import { preview } from 'linkylib';

const { html } = preview({
  kind: 'match',
  url: 'https://dimes.example/r/8412',
  participants: [{ name: 'Maya Chen', score: '112.4' }],
  image: { url: 'https://dimes.example/r/8412.png', width: 1200, height: 630, alt: 'Result card' },
});
console.log(html);
```

Put `html` in the `<head>` that **your server sends**. Chat apps do not run JavaScript, so tags added in the browser are never seen.

If your framework wants data instead of a string, use `tags`: the same tags as plain objects.

### Site-wide values

```js
import { createLinky } from 'linkylib';

const linky = createLinky({ siteName: 'Sunday Dimes', accentColor: '#F59E0B', locale: 'en-US' });
const { html, issues } = linky.preview(match);
```

### Fields of a match

| Field | What it is |
|---|---|
| `url` | Address of the page. Tracking parameters are removed |
| `participants` | One to ten people or teams: `name`, and optionally `score`, `result`, `avatar` |
| `status`, `competition`, `playedAt` | `Final`, `Week 9`, `2026-12-20T18:00:00-05:00` |
| `stats` | Up to twelve `{ label, value }` pairs |
| `image`, `images` | Main picture, and up to nine more for Discord |
| `title`, `description` | Written for you from the details when missing |
| `author`, `siteName`, `accentColor`, `locale` | Shown where the app has room |
| `card: false` | Leaves the Discord card out |

One picture of 1200 × 630 pixels under 600 KB works in every app.

### When something is wrong

`preview()` never throws. Problems come back in `issues`, each with a stable `code`, a plain message and a fix. Log them, or fail a test on them:

```js
for (const { level, code, message, fix } of issues) console.warn(level, code, message, fix);
```

## Check a page

```
npx linkylib check https://example.com/result/8412
```

It loads the page like a chat app, measures the pictures and reports what would break and how to fix it. It works on any website, also without this library.

| Exit code | Meaning |
|---|---|
| 0 | No errors |
| 1 | At least one error (with `--strict`, also a warning) |
| 2 | The page could not be checked |

The check compares a page with the published rules of each app. It does not post anything, so look at one real message before a launch. X and Telegram publish no exact rules and are reported as not checked.

## Mobile apps

See [Sharing from a mobile app](docs/guides/mobile-apps.md).

## Good to know

- **Chat apps have the last word.** They decide what to show and can change it. If Discord drops component embeds, the standard tags are still on the page.
- **Old previews stay for a while.** Discord keeps one for about 30 minutes. Test a fix with a new address, such as `?v=2`.
- **Previews are public.** Anyone with the link sees the names, scores and pictures you pass in, and chat apps keep copies. Leave out what a person has not agreed to publish.
- **linkylib sends nothing anywhere.** Only the `check` command uses the network, and only for the page you name and its pictures.

## Develop

```
npm ci
npm test
npm run demo          # http://localhost:4173/match/
npm run rules:drift   # compares every limit with the app's own documentation
```

Requirements and design: [docs/SRS.md](docs/SRS.md), [docs/DATA_CONTRACTS.md](docs/DATA_CONTRACTS.md), [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

MIT licence. Bundled packages are listed in [THIRD-PARTY-LICENSES.md](THIRD-PARTY-LICENSES.md).
