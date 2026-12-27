# Data Contracts — linkylib

Related: [SRS](SRS.md) · [Architecture](ARCHITECTURE.md)

## 1. Conventions

- Naming: camelCase fields, PascalCase types, dot-separated lowercase codes (`image.bytes`), kebab-case commands.
- Types: string, int, boolean, enum, `url` (absolute, http or https, no credentials), `timestamp` (RFC 3339 with offset or `Z`), `color` (`#RRGGBB`), `locale` (BCP 47), `timeZone` (IANA name).
- Missing optional fields are left out, never `null`.
- Money: decimal string plus ISO 4217 code. Never a floating-point number.
- Byte counts are UTF-8. 1 KB = 1,000 bytes. The WhatsApp limit is stated as "600 KB"; the smaller reading is used so that a pass is safe under both.
- All fields are `public` data: everything here ends up on a public page.

## 2. Versioning and compatibility

- The npm version is the contract version (semantic versioning). All contracts below start at 1.0.0 with package 1.0; in 0.x a minor version may break.
- Additive, optional change: minor. Rename, removal, new required field, changed meaning, removed code: major, with a migration note. The old form keeps working for one major version when that is possible.
- A chat app changes its rules: patch or minor. The golden files show the changed output; the changelog names the app.
- Changed look of a preset without an API change: minor, listed under "Changed look".
- Consumers ignore unknown fields. `preview()` reports unknown input fields as `info` issues.

## 3. Entities

### ENT-001 — PreviewInput  (v1.0.0)

What the site says about one page. System of record: the site. Retention: none, in memory only.

| Field                                       | Type      | Required            | Constraints                                                | Classification | Description                                                                 |
| ------------------------------------------- | --------- | ------------------- | ---------------------------------------------------------- | -------------- | --------------------------------------------------------------------------- |
| kind                                        | enum      | yes                 | `match`, `article`, `product`, `event`, `video`, `profile` | public         | Selects the preset and the ENT-005 fields                                   |
| url                                         | url       | yes                 |                                                            | public         | Address of the page                                                         |
| title                                       | string    | yes, except `match` | not blank                                                  | public         | Without the site name                                                       |
| description                                 | string    | no                  |                                                            | public         | Built from the details when missing (FR-005)                                |
| descriptionFormat                           | enum      | no                  | `plain` (default), `markdown`                              | public         | `markdown` keeps Discord formatting in the card; tags always get plain text |
| image                                       | Media     | no                  |                                                            | public         | Main picture                                                                |
| images                                      | Media[]   | no                  | at most 9                                                  | public         | More pictures for the card gallery                                          |
| author                                      | Person    | no                  |                                                            | public         |                                                                             |
| publishedAt                                 | timestamp | no                  |                                                            | public         |                                                                             |
| actions                                     | Action[]  | no                  | first 5 used                                               | public         | Link buttons, Discord only                                                  |
| siteName, accentColor, locale, labels, card |           | no                  | as in ENT-006                                              | public         | Override the default for this page                                          |

Relationships: ENT-001 1..1 ENT-005 by `kind`; 0..* ENT-002, ENT-004; 0..1 ENT-003.
Invariants: the fields of another kind are not accepted by the type; at run time they give an `info` issue.

### ENT-002 — Media  (v1.0.0)

A picture or video file. System of record: the site.

| Field         | Type   | Required | Constraints                                | Classification | Description                                                 |
| ------------- | ------ | -------- | ------------------------------------------ | -------------- | ----------------------------------------------------------- |
| url           | url    | yes      | ≤ 2,048 characters                         | public         | Direct file, not a page                                     |
| width, height | int    | no       | > 0, both or neither                       | public         | Pixels                                                      |
| alt           | string | no       | ≤ 1,024 in the card, ≤ 4,096 in tags       | public         | Missing alt text gives a `warning`                          |
| type          | string | no       | MIME type; else guessed from the file name | public         | Pictures: png, gif, jpeg, webp, avif. Video: mp4, webm, mov |

### ENT-003 — Person  (v1.0.0)

| Field  | Type   | Required | Constraints | Classification | Description                         |
| ------ | ------ | -------- | ----------- | -------------- | ----------------------------------- |
| name   | string | yes      | not blank   | public         | Published author, player or account |
| handle | string | no       | without `@` | public         |                                     |
| url    | url    | no       |             | public         |                                     |
| avatar | Media  | no       |             | public         | Card thumbnail                      |

### ENT-004 — Action  (v1.0.0)

| Field | Type   | Required | Constraints      | Classification | Description |
| ----- | ------ | -------- | ---------------- | -------------- | ----------- |
| label | string | yes      | ≤ 80 characters  | public         | Button text |
| url   | url    | yes      | ≤ 512 characters | public         |             |

### ENT-005 — Kind details  (v1.0.0)

Extra fields of ENT-001 for each kind. All are optional unless marked.

| Kind    | Fields                                                                                                                                                                                                        | Title in tags                                                | Built description                    | `og:type`     | Footer                        |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ | ------------------------------------ | ------------- | ----------------------------- |
| match   | `participants` (required, 1–10: `name` required, `score` string, `result` `win`/`loss`/`draw`, `avatar` Media), `status` string, `stats` (≤ 12: `label`, `value`), `competition` string, `playedAt` timestamp | `title`, else from participants (FR-006)                     | `status · label value · label value` | `website`     | competition · date            |
| article | `section` string, `readingMinutes` int, `updatedAt` timestamp                                                                                                                                                 | `title`                                                      | `author · date`                      | `article`     | section · reading time · date |
| product | `price` {`amount`, `currency`}, `previousPrice`, `availability` `inStock`/`preorder`/`soldOut`, `rating` {`value`, `max`, `count`}, `brand` string                                                            | `title`                                                      | `price · availability`               | `website`     | brand · rating                |
| event   | `startsAt` timestamp (required), `endsAt`, `timeZone` (required), `venue` string, `online` boolean, `status` `scheduled`/`postponed`/`cancelled`, `price`                                                     | `title`, with a status label first if postponed or cancelled | `date and time · venue`              | `website`     | organizer (`author`)          |
| video   | `file` Media, `durationSeconds` int, `views` int                                                                                                                                                              | `title`                                                      | `author · duration`                  | `video.other` | views · date                  |
| profile | `handle` string, `avatar` Media, `counts` (≤ 4: `label`, `value`)                                                                                                                                             | `title`                                                      | `@handle · label value`              | `profile`     | counts                        |

Invariants:

- A `score` is text, so `112.4`, `6–4 6–3` and `24` all work. The library never compares or computes scores.
- When there are 3 or more participants, the built title is `<first name> <score> · <n> players`, in input order, and the card lists all of them as details.
- When every source of the built description is missing, it is the site name, else the host name.
- `rating` is shown with its `max` and `count`, for example `4.6/5 (212)`; without `count` it shows `4.6/5`.

### ENT-006 — SiteDefaults  (v1.0.0)

System of record: the site's code.

| Field          | Type                          | Required | Constraints                                                               | Classification | Description                    |
| -------------- | ----------------------------- | -------- | ------------------------------------------------------------------------- | -------------- | ------------------------------ |
| siteName       | string                        | no       | ≤ 256 characters                                                          | public         | `og:site_name` and card header |
| accentColor    | color                         | no       |                                                                           | public         | Card edge, `theme-color`       |
| image          | Media                         | no       |                                                                           | public         | Used when a page has none      |
| locale         | locale                        | no       | default `en-US`                                                           | public         | Number, money and date format  |
| labels         | map                           | no       | keys in §3.2                                                              | public         | Replace built-in words         |
| card           | false or {`parts`, `payload`} | no       | parts: `header`, `title`, `text`, `details`, `media`, `actions`, `footer` | public         | `false` writes no Discord card |
| trackingParams | string[]                      | no       | added to the built-in list                                                | public         | FR-020                         |
| strict         | boolean                       | no       | default false                                                             | internal       | FR-004                         |

### ENT-007 — PreviewOutput  (v1.0.0)

| Field     | Type        | Required | Constraints                                                   | Classification | Description                 |
| --------- | ----------- | -------- | ------------------------------------------------------------- | -------------- | --------------------------- |
| tags      | Tag[]       | yes      | fixed order                                                   | public         |                             |
| html      | string      | yes      | same content as `tags`; empty when `url` or title is unusable | public         |                             |
| card      | DiscordCard | no       | absent when left out                                          | public         |                             |
| cardBytes | int         | no       | ≤ 3,000                                                       | public         | Size as written in the page |
| issues    | Issue[]     | yes      | worst first                                                   | internal       | Not written into the page   |

### ENT-008 — Tag  (v1.0.0)

`{ tag: "meta" | "link" | "script", attributes: map, content?: string }`

Written in this order, each at most once unless noted:

| Tag                                                                                    | Value                   | Written when                                                   |
| -------------------------------------------------------------------------------------- | ----------------------- | -------------------------------------------------------------- |
| `og:title`                                                                             | title                   | always                                                         |
| `og:description`, `description`                                                        | description, plain text | always                                                         |
| `og:url`, `link rel=canonical`                                                         | clean address (FR-020)  | always; canonical can be turned off if the site writes its own |
| `og:type`                                                                              | ENT-005                 | always                                                         |
| `og:site_name`                                                                         | siteName                | if set                                                         |
| `og:locale`                                                                            | locale with `_`         | if set                                                         |
| `og:image`, `og:image:type`, `og:image:width`, `og:image:height`, `og:image:alt`       | main picture            | if there is one; width and height only when known              |
| `og:video`, `og:video:type`, `og:video:width`, `og:video:height`                       | `file`                  | video kind with a direct file                                  |
| `article:published_time`, `article:modified_time`, `article:author`, `article:section` | dates, author, section  | article kind                                                   |
| `twitter:card`                                                                         | FR-019                  | always                                                         |
| `theme-color`                                                                          | accentColor             | if set                                                         |
| `script id=discord:component-embed`                                                    | DiscordCard             | if there is a card                                             |

Invariant: no value is empty.

### ENT-009 — DiscordCard  (v1.0.0)

Discord's own payload: `{ component: { type: 17, accent_color?, components: [...] } }`. Rules: §7.1.

Parts and how they are built:

| Part    | Discord component                                                  | Content                                                                       |
| ------- | ------------------------------------------------------------------ | ----------------------------------------------------------------------------- |
| header  | Text, inside a Section when there is an avatar or a square picture | `**Name** @handle` or `**Site name**`, then the kind as a link to the page    |
| title   | Text                                                               | `### title`                                                                   |
| text    | Text                                                               | description, only when the input gave one                                     |
| details | Text                                                               | rows `**label** value`: stats, price, availability, date, venue, participants |
| media   | Media gallery                                                      | main picture or video, then `images`                                          |
| actions | Action row                                                         | link buttons                                                                  |
| footer  | Text                                                               | `-# ` line from ENT-005                                                       |

Shortening order (FR-013), one step at a time until the card fits:

1. extra gallery pictures, last first; 2. text to 600, 300, then 150 characters; 3. detail rows beyond 6, then beyond 3; 4. footer; 5. actions, last first; 6. text part; 7. details part. Title, page link and main picture stay. Still too large: FR-014.

Invariants: text is cut between whole characters and ends with `…`; escapes are added after cutting, never cut in half; at most 40 components including the container.

### ENT-010 — Issue  (v1.0.0)

Used by `preview()` and by the checker (there called a finding).

| Field           | Type   | Required | Constraints                                                                         | Classification | Description                                        |
| --------------- | ------ | -------- | ----------------------------------------------------------------------------------- | -------------- | -------------------------------------------------- |
| code            | string | yes      | §5                                                                                  | public         | Stable                                             |
| level           | enum   | yes      | `error`, `warning`, `info`                                                          | public         | `error`: no preview or no card in at least one app |
| platform        | enum   | no       | `discord`, `whatsapp`, `imessage`, `slack`, `facebook`, `linkedin`, `x`, `telegram` | public         | Absent: all                                        |
| subject         | string | no       |                                                                                     | public         | Field name, tag name or file address               |
| measured, limit | string | no       | with unit                                                                           | public         | Both present for limit rules                       |
| message, fix    | string | yes      | one sentence each                                                                   | public         |                                                    |
| source          | url    | no       | from ENT-012                                                                        | public         | Always present on platform rules                   |

### ENT-011 — CheckReport  (v1.0.0)

| Field         | Type      | Required | Constraints                                     | Classification | Description               |
| ------------- | --------- | -------- | ----------------------------------------------- | -------------- | ------------------------- |
| url, finalUrl | url       | yes      |                                                 | public         | Asked and reached address |
| checkedAt     | timestamp | yes      |                                                 | public         |                           |
| version       | string    | yes      |                                                 | public         | Package version           |
| platforms     | map       | yes      | `ok`, `warning`, `error`, `notChecked` + reason | public         | Worst finding of each app |
| findings      | Issue[]   | yes      | worst first, then input order                   | public         |                           |
| seen          | object    | yes      | title, description, image, card present         | public         | What the server HTML held |

Invariants: `ok` needs every rule of that app to have run; a rule that could not run makes the app `notChecked` unless another rule failed.

### ENT-012 — PlatformRule  (v1.0.0)

One row of the rule table in §7. System of record: CMP-006.

| Field           | Type             | Required | Constraints              | Classification | Description                        |
| --------------- | ---------------- | -------- | ------------------------ | -------------- | ---------------------------------- |
| id              | string           | yes      | unique, never reused     | public         | For example `whatsapp.image.bytes` |
| platform, level | enum             | yes      | as in ENT-010            | public         |                                    |
| limit           | number or string | no       | with unit                | public         |                                    |
| source          | url              | yes      | official page of the app | public         |                                    |
| verifiedOn      | date             | yes      | ≤ 90 days old at release | public         | NFR-012                            |

### ENT-013 — ShareResult  (v1.0.0)

`{ status: "shared" | "copied" | "cancelled" | "failed", url }`. The chosen app is never part of it (CON-003).

### 3.1 Entity relationship overview

```mermaid
erDiagram
  SiteDefaults ||--o{ PreviewInput : "fills gaps of"
  PreviewInput ||--|| KindDetails : has
  PreviewInput ||--o{ Media : shows
  PreviewInput |o--o| Person : "written by"
  PreviewInput ||--o{ Action : offers
  PreviewInput ||--|| PreviewOutput : becomes
  PreviewOutput ||--|{ Tag : contains
  PreviewOutput ||--o| DiscordCard : contains
  PreviewOutput ||--o{ Issue : reports
  CheckReport ||--o{ Issue : contains
  PlatformRule ||--o{ Issue : explains
```
ShareResult has no relationships.

### 3.2 Label keys

`match`, `article`, `product`, `event`, `video`, `profile`, `price`, `was`, `inStock`, `preorder`, `soldOut`, `rating`, `when`, `where`, `online`, `postponed`, `cancelled`, `duration`, `views`, `minutesToRead`, `players`. English defaults (TBD-011).

## 4. Operations (APIs)

### API-001 — preview  (v1.0.0)

Style: function. `linky.preview(input: PreviewInput): PreviewOutput`; also exported alone as `preview(input, defaults?)`. Auth: n/a.
Request: ENT-001. Response: ENT-007.
Errors: content problems are issues; strict mode throws PreviewError (§5).
Idempotency / pagination / rate limit: pure function, no clock, no random values, no input or output.
Satisfies: FR-001, FR-003, FR-005 to FR-022, FR-024 to FR-026

### API-002 — createLinky  (v1.0.0)

Style: function. `createLinky(defaults: SiteDefaults): { preview }`.
Errors: wrong defaults are reported as issues on each preview; strict mode throws at set-up.
Idempotency / pagination / rate limit: n/a.
Satisfies: FR-002, FR-004, FR-023

### API-003 — toHtml  (v1.0.0)

Style: function. `toHtml(tags: Tag[]): string`. For sites that change the tag list first.
Errors: none; values are escaped whatever they hold.
Satisfies: FR-026

### API-004 — checkHtml  (v1.0.0)

Style: function, entry `linkylib/check`. `checkHtml(html: string, options: { url }): CheckReport`. No network.
Errors: never throws on page content.
Satisfies: FR-040

### API-005 — linkylib check  (v1.0.0)

Style: command. `linkylib check <url | file | -> [--url <address>] [--json] [--strict]`.
Response: text report or ENT-011 on standard output; progress and problems on standard error.
Exit: 0 no errors · 1 errors (with `--strict` also warnings) · 2 could not run (bad arguments, host not reached, unreadable file).
Requests: GET with the agent `linkylib-check/<version>`; the page first, then its pictures and linked card. Works with `localhost` so that a site can be tested before release.
Satisfies: FR-032 to FR-039

### API-006 — linkylib render  (v1.0.0)

Style: command. `linkylib render [--defaults <file>] [--tags]`; PreviewInput JSON on standard input.
Response: HTML, or the tag list as JSON with `--tags`; issues on standard error.
Exit: 0 written · 1 nothing usable to write · 2 input is not valid.
Satisfies: FR-029

### API-007 — share, attachShare  (v1.0.0)

Style: browser functions, entry `linkylib/share`.
`share({ url?, title?, text? }): Promise<ShareResult>`; `attachShare(button, options?): () => void` (the result disconnects it).
Errors: never rejects; `failed` is a status.
Satisfies: FR-041 to FR-043

### API-008 — LinkPreview  (v1.0.0)

Style: React component, entry `linkylib/react`. `<LinkPreview output={PreviewOutput} />`. Server or build rendering only.
Satisfies: FR-027

### API-009 — toNextMetadata, DiscordCardScript  (v1.0.0)

Style: function plus component, entry `linkylib/next`. `toNextMetadata(output): Metadata` for `generateMetadata`; `<DiscordCardScript output />` in the page, because Next.js metadata cannot hold the card script.
Satisfies: FR-028

### API-010 — preview.schema.json  (v1.0.0)

Style: file in the package, `linkylib/schema`. JSON Schema 2020-12 of ENT-001.
Satisfies: IR-004

## 5. Error model

Issue and finding shape: ENT-010. `PreviewError extends Error` has `code` plus `issue`. No correlation id: nothing is sent anywhere.

| Code                | Level     | Meaning                                                          |
| ------------------- | --------- | ---------------------------------------------------------------- |
| `url.invalid`       | error     | Page address missing, relative, or not http(s)                   |
| `title.missing`     | error     | No title and none could be built                                 |
| `card.omitted`      | error     | The card could not be made valid; standard tags remain           |
| `card.shortened`    | warning   | A part was cut (names the part)                                  |
| `card.part.unknown` | warning   | Part name not known                                              |
| `image.missing`     | warning   | No picture on the page or in the defaults                        |
| `image.alt.missing` | warning   | Picture without alt text                                         |
| `value.shortened`   | warning   | A tag value or label was cut to its limit                        |
| `value.dropped`     | warning   | A link or picture was left out because it is invalid or too long |
| `field.unknown`     | info      | Input field not known for this kind                              |
| ids in §7           | as listed | Checker findings use the rule id                                 |

## 6. Events and messages

No asynchronous messaging: the library is called directly and nothing is hosted.

## 7. External integration contracts

What each app reads and its published limits, read 2026-12-27 (sources R1 to R8 in SRS §2). Every row with an id is one ENT-012 rule. "—" in Level means a fact that the library follows but does not check.

### 7.1 Discord component embed (R1)

| Rule id                | Level | Rule                                                                                                                                                                                                                                                     |
| ---------------------- | ----- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `discord.card.json`    | error | Script `id="discord:component-embed"` with type `application/json` or `application/vnd.discord.component-embed+json` holds valid JSON; or `<link rel="discord:component-embed">` to an absolute address on the same host, a subdomain or a parent domain |
| `discord.card.bytes`   | error | ≤ 3,000 bytes, escapes counted at full length                                                                                                                                                                                                            |
| `discord.card.root`    | error | Exactly one Container (17) at the top, none inside it                                                                                                                                                                                                    |
| `discord.card.count`   | error | ≤ 40 components including the container                                                                                                                                                                                                                  |
| `discord.card.types`   | error | Only types 1, 2, 9, 10, 11, 12, 14, 17, 24, 25, 26                                                                                                                                                                                                       |
| `discord.card.button`  | error | Style 5 only; keys `id`, `type`, `url`, `style`, `label`, `emoji`, `disabled`; label ≤ 80, address ≤ 512 characters; at most 5 in a row                                                                                                                  |
| `discord.card.section` | error | 1 to 3 texts plus one accessory                                                                                                                                                                                                                          |
| `discord.card.gallery` | error | ≤ 10 gallery items in the whole card                                                                                                                                                                                                                     |
| `discord.card.media`   | error | http(s), ≤ 2,048 characters, alt text ≤ 1,024; png, gif, jpg, webp, avif, mp4, webm, mov                                                                                                                                                                 |
| —                      | —     | Read from server HTML without JavaScript. Invalid cards fall back to the standard preview or remove it. Discord states that the format may change                                                                                                        |

### 7.2 Discord standard preview and fetch (R2)

| Rule id               | Level | Rule                                                                     |
| --------------------- | ----- | ------------------------------------------------------------------------ |
| `discord.status`      | error | Final answer is 2xx                                                      |
| `discord.redirects`   | error | ≤ 5                                                                      |
| `discord.time`        | error | Page and pictures ≤ 10 s in total                                        |
| `discord.type`        | error | `text/html` or `application/xhtml+xml`, not sent as an attachment        |
| `discord.sitename`    | error | `og:site_name` ≤ 256 characters                                          |
| `discord.alt`         | error | Alt text ≤ 4,096 characters                                              |
| `discord.address`     | error | Addresses ≤ 2,048 characters                                             |
| `discord.title`       | info  | Shown up to 70 bytes                                                     |
| `discord.description` | info  | Shown up to 350 bytes                                                    |
| —                     | —     | Preview kept about 30 minutes; first non-empty title and description win |

### 7.3 WhatsApp (R3)

| Rule id                  | Level   | Rule                                                          |
| ------------------------ | ------- | ------------------------------------------------------------- |
| `whatsapp.required`      | error   | `og:title`, `og:description`, `og:url` in the head, not empty |
| `whatsapp.position`      | error   | Tags within the first 300 KB of HTML                          |
| `whatsapp.image.bytes`   | error   | < 600 KB                                                      |
| `whatsapp.image.width`   | warning | ≥ 300 pixels                                                  |
| `whatsapp.image.ratio`   | warning | ≤ 4:1                                                         |
| `whatsapp.image.address` | error   | Absolute                                                      |
| `whatsapp.description`   | info    | About 80 characters are recommended                           |

### 7.4 Apple Messages (R4)

| Rule id                | Level   | Rule                                                                      |
| ---------------------- | ------- | ------------------------------------------------------------------------- |
| `imessage.title`       | warning | `og:title` present, without the site name                                 |
| `imessage.image.width` | warning | ≥ 900 pixels recommended; under 150 it may be ignored or shown as an icon |
| `imessage.page.bytes`  | error   | Page ≤ 1 MB                                                               |
| `imessage.files.bytes` | error   | Linked files ≤ 10 MB                                                      |
| `imessage.metarefresh` | error   | No redirect by `<meta>` or JavaScript                                     |
| —                      | —       | Same tags for every user agent; text inside pictures is discouraged       |

### 7.5 Others

| Rule id                 | Level   | Rule                                                                                                                                | Source |
| ----------------------- | ------- | ----------------------------------------------------------------------------------------------------------------------------------- | ------ |
| `slack.tags`            | error   | Open Graph, `twitter:` or oEmbed tags present. No published size limits. A site cannot send a layout without an installed Slack app | R5     |
| `facebook.image.pixels` | error   | ≥ 200 × 200                                                                                                                         | R6     |
| `facebook.image.bytes`  | error   | ≤ 8 MB                                                                                                                              | R6     |
| `facebook.image.shape`  | info    | 1200 × 630 recommended                                                                                                              | R6     |
| `linkedin.required`     | error   | `og:title`, `og:image`, `og:description`, `og:url` present                                                                          | R7     |
| `linkedin.image.bytes`  | error   | ≤ 5 MB                                                                                                                              | R7     |
| `linkedin.image.pixels` | warning | ≥ 1200 × 627; under 401 wide becomes a small thumbnail                                                                              | R7     |
| —                       | —       | X, Telegram, Signal, Teams: no confirmed rules (TBD-007), reported as `notChecked`                                                  |        |

### 7.6 Failure behavior

The library contacts none of these apps. If an app changes or stops reading a format, the page still holds the standard tags. The site needs a new package version only for the changed look.

### 7.7 Browser share menu (R9)

`navigator.share({ url, title, text })` inside a user action. The browser does not say which app was chosen. The clipboard is the fallback.

## 8. Data classification, retention, and residency

| Entity             | Classification | Retention                 | Residency                     | Deletion rule |
| ------------------ | -------------- | ------------------------- | ----------------------------- | ------------- |
| ENT-001 to ENT-009 | public         | none, in memory           | the site's own server         | n/a           |
| ENT-010, ENT-011   | public         | none; printed or returned | the developer's machine or CI | n/a           |
| ENT-012            | public         | shipped in the package    | npm                           | n/a           |
| ENT-013            | public         | none                      | the visitor's browser         | n/a           |

Names of authors and players can be personal data. The site decides what to publish; chat apps keep copies under their own rules. The README says so.

## 9. Migrations and deprecations

| Contract | From → To | Change | Migration | Deprecated until |
| -------- | --------- | ------ | --------- | ---------------- |

None: first version.

## Revision history

| Rev | Date                      | Commit | Mode | Summary                                                                |
| --- | ------------------------- | ------ | ---- | ---------------------------------------------------------------------- |
| 1   | 2026-12-27T02:27:49-05:00 | —      | INIT | Initial contracts: ENT-001–ENT-013, API-001–API-010, platform rules §7 |
