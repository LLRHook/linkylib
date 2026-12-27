# Architecture — linkylib

Related: [SRS](SRS.md) · [Data Contracts](DATA_CONTRACTS.md)

## 1. Goals and quality drivers

| Driver                          | Source                   | Architectural response                                                                     |
| ------------------------------- | ------------------------ | ------------------------------------------------------------------------------------------ |
| Runs in every JavaScript set-up | NFR-014, NFR-015, IR-006 | Pure core without `node:` imports; thin adapters around it                                 |
| Never breaks a page             | FR-003, FR-014, NFR-007  | Problems are data; the card is validated before it is written; standard tags always remain |
| Formats of the apps change      | NFR-012                  | All limits in one table with source and date; encoders and checker both read it            |
| No embed knowledge needed       | NFR-005                  | Input describes content, never components                                                  |
| One maintainer, no budget       | CON-004, NFR-011         | No hosting, no runtime dependencies, one package                                           |
| Hostile text in titles          | NFR-008, FR-015          | One place that escapes for HTML, one for Discord text                                      |

## 2. Constraints

CON-001 to CON-007. The preview is read by the chat app's server after the message is sent, so everything must be in the HTML that the site's server sends.

## 3. System context (C4 level 1)

```mermaid
flowchart LR
  dev[Site developer] -->|describes content| site[Website or app server<br/>with linkylib]
  dev -->|linkylib check| cli[linkylib command]
  cli -->|GET| site
  visitor[Site visitor] -->|share button| site
  visitor -->|sends link| chat[Discord, WhatsApp, iMessage,<br/>Slack and others]
  chat -->|GET page| site
  chat -->|preview| reader[Chat reader]
  maint[Maintainer] -->|releases| npm[(npm registry)]
  npm -->|install| dev
```
The visitor sends only a link. The chat app then fetches the page and reads its tags. linkylib runs inside the site's own server or build and has no connection to the chat apps. A mobile app takes part by sharing a link to such a page.

## 4. Containers and components (C4 level 2)

```mermaid
flowchart TB
  subgraph pkg[npm package linkylib]
    core[CMP-001 Core]
    presets[CMP-002 Presets]
    discord[CMP-003 Discord encoder]
    tags[CMP-004 Tag encoder]
    head[CMP-005 Head writer]
    rules[CMP-006 Platform rules]
    check[CMP-007 Checker]
    cli[CMP-008 Command line]
    share[CMP-009 Share helper]
    adapt[CMP-010 React and Next.js adapters]
  end
  core --> presets
  core --> discord
  core --> tags
  core --> head
  discord --> rules
  tags --> rules
  check --> rules
  cli --> check
  cli --> core
  adapt --> core
  demo[CMP-011 Examples, demo, docs] --> core
  ci[CMP-012 Release and drift pipeline] --> rules
```

| Id      | Component                  | Responsibility                                                                 | Technology     | Owns data                 | Exposes                   | Depends on                         |
| ------- | -------------------------- | ------------------------------------------------------------------------------ | -------------- | ------------------------- | ------------------------- | ---------------------------------- |
| CMP-001 | Core                       | Validates input, applies defaults, runs the steps, collects issues             | §4.1 package   | ENT-001, ENT-006, ENT-007 | API-001, API-002, API-010 | CMP-002, CMP-003, CMP-004, CMP-005 |
| CMP-002 | Presets                    | One pure function per kind: content to named parts, title, description, labels | §4.1 package   | ENT-005                   | internal                  | —                                  |
| CMP-003 | Discord encoder            | Parts to card, escaping, shortening, validation                                | §4.1 package   | ENT-009                   | internal                  | CMP-006                            |
| CMP-004 | Tag encoder                | Content to standard tags, clean address, picture layout                        | §4.1 package   | ENT-008                   | internal                  | CMP-006                            |
| CMP-005 | Head writer                | Tags to safe HTML                                                              | §4.1 package   | —                         | API-003                   | —                                  |
| CMP-006 | Platform rules             | The table of limits, with source and date                                      | §4.1 package   | ENT-010, ENT-012          | internal                  | —                                  |
| CMP-007 | Checker                    | Reads HTML, measures pictures, applies the rules                               | §4.1 package   | ENT-011                   | API-004                   | CMP-006                            |
| CMP-008 | Command line               | `check`, `render`, network access, printing                                    | §4.1 package   | —                         | API-005, API-006          | CMP-001, CMP-007                   |
| CMP-009 | Share helper               | Share menu, clipboard, status message                                          | §4.1 package   | ENT-013                   | API-007                   | —                                  |
| CMP-010 | Adapters                   | React component, Next.js metadata                                              | §4.1 package   | —                         | API-008, API-009          | CMP-001                            |
| CMP-011 | Examples, demo, docs       | One example per set-up, public demo pages, README, mobile guide                | §4.1 package   | —                         | web pages                 | CMP-001                            |
| CMP-012 | Release and drift pipeline | Tests on every runtime, size gate, publishing, weekly look at the rule sources | GitHub Actions | —                         | npm releases              | all                                |

Boundary rule: CMP-001 to CMP-006 import nothing from `node:` or the browser. Only CMP-008 opens network connections. CI enforces both.

### 4.1 Stack decision

Decided by: ADR-001 (Proposed) · Layout: single tier at `.` · Root runner: none (npm scripts) · Checked: 2026-12-27

| Tier    | Path | CMP                | Kind          | Language       | Framework | Build / package manager          | Test layers (runner)                                                                                                                                                                | Lint / format / type                                        | Data stores | Run shape                   |
| ------- | ---- | ------------------ | ------------- | -------------- | --------- | -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- | ----------- | --------------------------- |
| package | .    | CMP-001 to CMP-012 | library + CLI | TypeScript 7.1 | none      | tsdown 0.23 / npm on Node 26 LTS | unit, golden, property (Vitest 5.1, fast-check 5.0); integration (Vitest against a local HTTP server and built examples); browser (Vitest browser mode with Playwright); a11y (axe) | Biome 2.6; `tsc`; publint 0.3; `@arethetypeswrong/cli` 0.18 | none        | imported, or `npx linkylib` |

Peer ranges agree: tsdown 0.23 accepts TypeScript 7 and publint 0.3. Local development also works on Node 24 (24.11 or newer, needed by tsdown). The second-opinion card test (ADR-003) needs Node 24.22 or 26.12, so it runs in CI and is skipped with a notice on older versions.

Entry points: `linkylib` (core), `linkylib/check`, `linkylib/share`, `linkylib/react`, `linkylib/next`, `linkylib/schema`, command `linkylib`.

## 5. Runtime views

### 5.1 A shared link gets its preview (FR-001, FR-012, FR-017)

```mermaid
sequenceDiagram
  participant V as Visitor
  participant C as Chat app server
  participant S as Site server
  participant L as linkylib
  V->>C: sends the link
  C->>S: GET page
  S->>L: preview(content)
  L->>L: defaults, preset, tags, card, checks
  L-->>S: html, tags, issues
  S-->>C: page with tags in head
  C->>S: GET picture
  C-->>V: preview in the conversation
```

### 5.2 The content does not fit in a card (FR-013, FR-014)

```mermaid
sequenceDiagram
  participant S as Site server
  participant K as Core
  participant D as Discord encoder
  participant R as Platform rules
  S->>K: preview(long content)
  K->>D: parts
  loop until it fits or no step is left
    D->>R: size and structure valid?
    R-->>D: too large
    D->>D: next shortening step
  end
  alt valid
    D-->>K: card and a warning
  else still invalid
    D-->>K: no card and an error issue
  end
  K-->>S: standard tags, with the card if valid
```

### 5.3 Checking a page (FR-032 to FR-037)

```mermaid
sequenceDiagram
  participant U as Developer
  participant X as Command line
  participant S as Site
  participant H as Checker
  U->>X: linkylib check URL
  X->>S: GET page (bounded, at most 5 redirects)
  alt host not reached
    X-->>U: reason, exit 2
  else page received
    X->>S: GET pictures (bounded)
    X->>H: HTML, response facts, picture bytes
    H-->>X: CheckReport
    X-->>U: result per app, exit 0 or 1
  end
```

### 5.4 Share button (FR-041 to FR-043)

```mermaid
sequenceDiagram
  participant V as Visitor
  participant B as Share helper
  participant W as Browser
  V->>B: click
  B->>B: clean link
  alt share menu exists
    B->>W: navigator.share
    W-->>B: done or cancelled
  else no share menu
    B->>W: copy to clipboard
    B-->>V: "Link copied" status
  end
```

## 6. Deployment view

| Place                                         | What runs there                      | Cost                         |
| --------------------------------------------- | ------------------------------------ | ---------------------------- |
| The site's own server, edge function or build | Core, adapters                       | The site's                   |
| Visitor's browser                             | Share helper only                    | None                         |
| Developer's machine or CI                     | Command line                         | None                         |
| npm registry                                  | The package                          | Free for public packages     |
| GitHub                                        | Repository, CI, demo pages (TBD-008) | Free for public repositories |

There is no server, database, tenancy or scaling unit of our own. Expected run cost: 0 USD per month at any number of users, because each site serves its own previews.

## 7. Cross-cutting concepts

### 7.1 Security (authn, authz, secrets, encryption in transit/at rest)

- No accounts and no secrets in the product.
- HTML: attribute values are escaped in CMP-005. In the card script `<`, `>`, `&`, U+2028 and U+2029 are written as `\u` escapes, so the script element cannot be closed early. Those escapes count towards the 3,000 bytes, so the size is measured after escaping.
- Discord text: formatting characters are escaped in CMP-003 (FR-015).
- The checker's network part is in the command only, so installing the library does not put a "fetch any address" function on a server (ADR-006).
- Terminal output: control characters from a page are removed before printing.
- Publishing: from CI with npm trusted publishing and provenance; no long-lived npm token.

### 7.2 Observability (logs, metrics, traces, alerts)

The library writes no logs. Sites can log `issues` by code (NFR-017). The weekly drift job opens one repository issue when a source page changes.

### 7.3 Error handling and resilience (timeouts, retries, idempotency)

Content problems are returned as issues (ADR-005). The checker uses one 10 s budget for the page with its pictures, no retries, and never reports `ok` for something it could not measure.

### 7.4 Configuration and environments

SiteDefaults in code. No environment variables and no configuration file, except `--defaults` for `render`.

### 7.5 Data management (backups, migrations, retention enforcement)

No stored data.

## 8. Architecture decisions

### ADR-001 — Code stack: one TypeScript package

Status: Proposed
Context: CON-007, NFR-014, NFR-015, IR-006. One maintainer.
Decision: One npm package with several entry points, written as ES modules. Node 22.12 and newer can also `require` it. Built with tsdown, tested with Vitest, linted with Biome.
Alternatives: Scores over NFR fit ×2, maintainability ×2, reach, tests, familiarity (max 21). One TypeScript package, 20. Monorepo with one package per adapter, 16: smaller installs, but several versions to keep in step. Rust core compiled to WebAssembly with bindings, 12: reaches more languages, but is larger than NFR-002 allows and is slower to start on edge platforms.
Consequences: Native packages for other languages are separate later work; the JSON Schema plus golden files are their test base.

### ADR-002 — No runtime dependencies

Status: Proposed
Context: NFR-002, NFR-011.
Decision: The core uses nothing external. The checker needs an HTML parser (`htmlparser2`) and a picture-size reader; they are bundled into the command and `linkylib/check` with their licences.
Alternatives: Normal dependencies — every site would install them for a tool used only in development. A second package for the command — two things to version.
Consequences: Security fixes in bundled parts need a release of our own; the update bot must watch development dependencies too.

### ADR-003 — Own Discord encoder

Status: Proposed (TBD-003)
Context: FR-012 to FR-015, NFR-007, NFR-011, NFR-014. `discord-component-embed` is a good, Apache-2.0 package for hand-made cards.
Decision: Write a small encoder for the seven parts. Use `discord-component-embed` in tests only, as an independent second opinion.
Alternatives: Depend on it — it is a release candidate, asks for Node 24.22 or 26.12 and newer, covers Discord only, and throws on oversized cards where we must shorten. Contribute presets there — it has no place for the other apps.
Consequences: We follow Discord's changes ourselves; the second opinion shows when we are behind. Its authors may add presets later, so talk to them before 1.0.

### ADR-004 — Card inside the page, not in a linked file

Status: Proposed
Context: Discord accepts an inline script or a linked JSON file.
Decision: Inline only.
Alternatives: Linked JSON — the site needs one more route, and Discord one more request inside its 10 s.
Consequences: Up to 3 KB is added to each page. Every visitor downloads it.

### ADR-005 — Content problems are returned, not thrown

Status: Proposed
Context: FR-003, FR-004. The library runs while a page is built.
Decision: `preview()` returns issues; `strict` turns errors into exceptions for tests and development.
Alternatives: Always throw — a missing picture becomes a server error. Log to the console — libraries should not write there.
Consequences: Sites can miss problems. The README example shows `strict` outside production, and the checker finds the rest.

### ADR-006 — Network access only in the command

Status: Proposed
Context: NFR-010, NFR-016. A `checkUrl()` function on a public server could be used to reach private addresses.
Decision: `checkHtml()` works on text. Only the command fetches.
Alternatives: `checkUrl()` with address filtering — hard to make right (redirects, DNS changes) and not needed for the approved scope.
Consequences: A hosted checker would need that filtering first.

### ADR-007 — One rule table for writing and checking

Status: Proposed
Context: NFR-012, FR-033.
Decision: Encoders and checker read CMP-006.
Alternatives: Limits next to the code that uses them — the two sides drift apart.
Consequences: A wrong rule is wrong on both sides, so the real-app test in FR-044 and the second opinion in ADR-003 stay necessary.

## 9. Risks and technical debt

| Risk                                                          | Likelihood | Impact | Mitigation                                                                               | Related                   |
| ------------------------------------------------------------- | ---------- | ------ | ---------------------------------------------------------------------------------------- | ------------------------- |
| Discord changes or limits component embeds                    | Medium     | High   | Standard tags always present; weekly drift job; card can be switched off with one option | NFR-012, FR-014           |
| Few people use it                                             | High       | Medium | Small pilot first; go on only after one outside site uses it                             | TBD-009                   |
| `discord-component-embed` or `next-seo` adds the same presets | Medium     | Medium | The value is all apps plus the checker; contact the authors before 1.0                   | ADR-003                   |
| Rules read wrongly or incomplete (X, Telegram, Slack)         | Medium     | Medium | Checker says `not checked`; real posts before each minor release                         | TBD-006, TBD-007, TBD-014 |
| Upkeep for one person                                         | Medium     | Medium | No hosting, no runtime dependencies, one package                                         | CON-004                   |
| Name taken before publishing                                  | Low        | Low    | `linky-lib` was also free on 2026-12-27                                                  | TBD-002                   |
| Next.js sends metadata late or outside the head               | Medium     | Medium | Example is checked without JavaScript in CI                                              | FR-028                    |

## Revision history

| Rev | Date                      | Commit | Mode | Summary                                                |
| --- | ------------------------- | ------ | ---- | ------------------------------------------------------ |
| 1   | 2026-12-27T02:27:49-05:00 | —      | INIT | Initial architecture: CMP-001–CMP-012, ADR-001–ADR-007 |
