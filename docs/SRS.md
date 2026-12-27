# Software Requirements Specification — linkylib

Conforms to the SRS content outline of ISO/IEC/IEEE 29148:2018 §9.6.
Related: [Data Contracts](DATA_CONTRACTS.md) · [Architecture](ARCHITECTURE.md)
Status: Draft

## 1. Introduction

### 1.1 Purpose

This document says what the first releases of linkylib do. It is for the owner who approves the scope, and for the people or agents who build and test it.

### 1.2 Scope

linkylib is a free library that a website or app installs so that links shared from it get a correct, good-looking preview in chat apps. The developer describes the content ("this is a match result") and the library writes everything the chat apps read.

It will:

- turn one content object into a Discord card plus the standard tags that WhatsApp, iMessage, Slack, Facebook, LinkedIn and X read;
- offer six presets: match result, article, product, event, video, profile;
- check any page and explain what is wrong;
- help a site share its clean link.

It will not, in these releases:

- post messages, run a bot, or change links after someone sends them (that is Linky);
- host previews, pictures or a generator service;
- create pictures (`@vercel/og` and satori do that);
- write SEO structured data (JSON-LD) or oEmbed;
- control the layout in WhatsApp, iMessage or Slack: those apps show title, text and picture in their own style;
- support languages other than JavaScript and TypeScript natively (see FR-029).

What exists already: `next-seo` and `unhead` write tags, `discord-component-embed` writes Discord cards, `open-graph-scraper` reads tags. On 2026-12-27 no package was found that goes from a kind of content to both outputs and then checks the result.

Success measures: NFR-005 is met; one website outside the owner's projects uses the library (TBD-009).

### 1.3 Product perspective

A standalone package. It takes its design from Linky's cards but shares no code (CON-005). Context diagram: ARCHITECTURE.md §3.

#### 1.3.1 System interfaces

Chat apps fetch the page of the site; linkylib never contacts them. Their rules are in DATA_CONTRACTS.md §7.

#### 1.3.2 User interfaces

| Surface                                            | Who uses it                 | Target                                              |
| -------------------------------------------------- | --------------------------- | --------------------------------------------------- |
| Library API                                        | Site developer              | TypeScript types, a doc comment on each public name |
| Command line (`linkylib check`, `linkylib render`) | Site developer, CI          | Readable without colour, 80 columns                 |
| Web share button                                   | Site visitor                | WCAG 2.2 AA (NFR-006)                               |
| Previews in chat apps                              | People who read the message | Layout in FR-012                                    |
| Demo pages, documentation                          | Site developer              | WCAG 2.2 AA for the demo pages                      |

#### 1.3.3 Hardware interfaces

None: software library only.

#### 1.3.4 Software interfaces

Operations API-001 to API-010. External contracts: DATA_CONTRACTS.md §7.

#### 1.3.5 Communications interfaces

Only the `check` command uses the network: HTTP and HTTPS GET requests.

#### 1.3.6 Memory constraints

No separate limit. Fetch sizes are bounded by NFR-010.

#### 1.3.7 Operations

Nothing to operate, back up or restore. Support is best effort through repository issues.

#### 1.3.8 Site adaptation requirements

Each site sets its SiteDefaults (ENT-006) once.

### 1.4 Product functions

- Content in, preview out: FR-001 to FR-005
- Six presets: FR-006 to FR-011
- Discord card: FR-012 to FR-016
- Standard tags: FR-017 to FR-021
- Customization: FR-022 to FR-024
- Works with any site or app: FR-025 to FR-031
- Checker: FR-032 to FR-040
- Share helper: FR-041 to FR-043
- Demo: FR-044

### 1.5 User characteristics

| User class     | Description                                                  | Technical expertise                             | Permissions             |
| -------------- | ------------------------------------------------------------ | ----------------------------------------------- | ----------------------- |
| Site developer | Adds the library to a website or to the server behind an app | Knows their own framework, nothing about embeds | Own code base           |
| Site visitor   | Presses the share button                                     | None                                            | None needed             |
| Chat reader    | Sees the preview                                             | None                                            | None needed             |
| Maintainer     | Releases the library, keeps rules current                    | TypeScript, npm                                 | Repository, npm package |

### 1.6 Limitations

- Chat apps decide what they show. WhatsApp calls its previews best effort; Discord says link previews may change.
- A preview belongs to a public web address. Content behind a login shows only what the public page shows.
- Chat apps keep old previews for a while (Discord about 30 minutes), so a fixed page may look broken for that time.

### 1.7 Assumptions and dependencies

- The site can change the HTML that its server or build sends. If not, the library cannot help.
- Discord component embeds stay available to every website without registration.
- The platform rules read on 2026-12-27 are correct; NFR-012 keeps checking this.
- Each default marked "Proposed" was chosen without an interview and is open until its TBD is closed.

### 1.8 Apportioning of requirements

| Phase            | Scope (FR/NFR ids)                                                                                                                                                                                                                                                      | Exit criteria                                                                                                                       |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Pilot (0.1)      | FR-001 to FR-003, FR-005, FR-006, FR-012 to FR-015, FR-017 to FR-020, FR-025, FR-026, FR-031 to FR-037, FR-044 for the match preset; NFR-004, NFR-007 to NFR-012, NFR-014 to NFR-017; IR-001, IR-002, IR-003 for `check` only, IR-006 for Node only; CON-001 to CON-007 | The match demo passes FR-044 in Discord, WhatsApp, Messages and Slack; `check` finds all planted faults in the broken-page fixtures |
| Production (1.0) | FR-004, FR-007 to FR-011, FR-016, FR-021 to FR-023, FR-027 to FR-030, FR-038 to FR-043; FR-044 for all presets; NFR-001 to NFR-003, NFR-005, NFR-006, NFR-013; IR-003 to IR-006                                                                                         | One outside site uses the pilot (TBD-009); all Must requirements verified                                                           |
| Later            | FR-024; picture creation; native Python and PHP packages; hosted preview page; oEmbed; JSON-LD                                                                                                                                                                          | Decided after 1.0 from real requests                                                                                                |

## 2. References

| Ref | Source                                                                                                                                                               | Read       |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- |
| R1  | Discord, Component embeds — https://docs.discord.com/developers/link-previews/component-embeds                                                                       | 2026-12-27 |
| R2  | Discord, Link previews overview — https://docs.discord.com/developers/link-previews/overview                                                                         | 2026-12-27 |
| R3  | WhatsApp, Link previews — https://developers.facebook.com/documentation/business-messaging/whatsapp/link-previews/                                                   | 2026-12-27 |
| R4  | Apple TN3156, Create rich previews for Messages — https://developer.apple.com/documentation/technotes/tn3156-create-rich-previews-for-messages                       | 2026-12-27 |
| R5  | Slack, Unfurling links in messages — https://docs.slack.dev/messaging/unfurling-links-in-messages/ ; robots — https://api.slack.com/robots                           | 2026-12-27 |
| R6  | Facebook, Sharing for webmasters — https://developers.facebook.com/docs/sharing/webmasters ; images — https://developers.facebook.com/docs/sharing/webmasters/images | 2026-12-27 |
| R7  | LinkedIn, Make your website shareable — https://www.linkedin.com/help/linkedin/answer/a521928                                                                        | 2026-12-27 |
| R8  | Open Graph protocol — https://ogp.me                                                                                                                                 | 2026-12-27 |
| R9  | W3C Web Share API, Working Draft 2022-06-07 — https://www.w3.org/TR/2022/WD-web-share-20220607/                                                                      | 2026-12-27 |
| R10 | `discord-component-embed` 1.2.0-rc.0 (Apache-2.0) — https://www.npmjs.com/package/discord-component-embed                                                            | 2026-12-27 |
| R11 | WCAG 2.2 — https://www.w3.org/TR/WCAG22/                                                                                                                             | standard   |

Requirement sources: "User idea message" is the owner's description of the product. "Approved scope" is the first-version proposal that the owner answered with "yes write the full spec". "Proposed default" was not discussed.

## 3. Requirements

### 3.1 Functions

#### 3.1.1 Content in, preview out

#### FR-001 — One call creates the whole preview

The system shall turn one PreviewInput object into one PreviewOutput through a single function call.

- Priority: Must
- Rationale: The developer describes the content once and needs no knowledge of embeds.
- Source: User idea message, 2026-12-27
- Verification: Test
- Status: Proposed
- Delivery: Not started
- UI: library API — `preview()`
- Acceptance:
  - Given a valid match input, when `preview()` runs, then the output holds the tag list, the HTML string, the Discord card and an empty issue list.
  - Given the same input twice, when `preview()` runs twice, then both outputs are byte-identical.
- Traces: ENT-001, ENT-007, API-001, CMP-001

#### FR-002 — Site defaults

The system shall fill each field that an input omits from the SiteDefaults given at set-up.

- Priority: Must
- Rationale: Site name, colour and fallback image are the same on every page.
- Source: User idea message, 2026-12-27
- Verification: Test
- Status: Proposed
- Delivery: Not started
- UI: library API — `createLinky()`
- Acceptance:
  - Given defaults with a site name, when an input has none, then the output uses the default site name.
  - Given defaults with an accent colour, when an input sets its own, then the input wins.
- Traces: ENT-001, ENT-006, API-002, CMP-001

#### FR-003 — Content problems never break a page

The system shall report each content problem as an Issue in the output instead of throwing an exception.

- Priority: Must
- Rationale: A missing picture must not turn a page into a server error.
- Source: Proposed default (ADR-005)
- Verification: Test
- Status: Proposed
- Delivery: Not started
- UI: library API — `issues` list
- Acceptance:
  - Given an input without an image, when `preview()` runs, then it returns HTML plus a `warning` issue naming the image.
  - Given an input whose `url` is not an absolute http or https URL, when `preview()` runs, then `html` is empty and one `error` issue names `url`.
- Traces: ENT-007, ENT-010, API-001, CMP-001

#### FR-004 — Strict mode

The system shall throw a PreviewError on the first `error` issue when strict mode is on.

- Priority: Should
- Rationale: Tests and local development should fail loudly.
- Source: Proposed default (ADR-005)
- Verification: Test
- Status: Proposed
- Delivery: Not started
- UI: library API — `strict` option
- Acceptance:
  - Given strict mode, when the input has no usable `url`, then a PreviewError with the issue code is thrown.
  - Given strict mode, when the input has only `warning` issues, then nothing is thrown.
- Traces: ENT-006, ENT-010, API-002, CMP-001

#### FR-005 — Description is never empty

The system shall build a description from the details of the content kind when the input has none.

- Priority: Must
- Rationale: WhatsApp needs a non-empty description (rule `whatsapp.required`).
- Source: Proposed default (derived from the WhatsApp rule)
- Verification: Test
- Status: Proposed
- Delivery: Not started
- UI: library API — output tags
- Acceptance:
  - Given a match input without a description, when `preview()` runs, then `og:description` states the status plus the first two stats.
  - Given an article input without a description, author or date, when `preview()` runs, then `og:description` is the site name, or else the host name.
- Traces: ENT-001, ENT-005, API-001, CMP-002

#### 3.1.2 Presets

#### FR-006 — Match-result preset

The system shall provide a `match` preset for the result of a game or match.

- Priority: Must
- Rationale: First preset to ship; Linky already has the score-card layout.
- Source: Approved scope, 2026-12-27
- Verification: Test
- Status: Proposed
- Delivery: Not started
- UI: library API — `kind: "match"`
- Acceptance:
  - Given two participants with scores and no title, when `preview()` runs, then the title is `<A> <score>–<score> <B>`.
  - Given one participant with a score, when `preview()` runs, then the title is `<name>: <score>`.
  - Given two participants without scores, when `preview()` runs, then the title is `<A> – <B>`.
  - Given stats, when the card is built, then each stat is one `**label** value` row in input order.
- Traces: ENT-001, ENT-005, API-001, CMP-002

#### FR-007 — Article preset

The system shall provide an `article` preset for written content.

- Priority: Must
- Rationale: Most common shared page.
- Source: Approved scope, 2026-12-27
- Verification: Test
- Status: Proposed
- Delivery: Not started
- UI: library API — `kind: "article"`
- Acceptance:
  - Given an author and a publish date, when `preview()` runs, then the card header names the author, the last line shows the date, and `og:type` is `article`.
- Traces: ENT-001, ENT-003, ENT-005, API-001, CMP-002

#### FR-008 — Product preset

The system shall provide a `product` preset for an item on sale.

- Priority: Must
- Rationale: Price and availability are what a reader looks for.
- Source: Approved scope, 2026-12-27
- Verification: Test
- Status: Proposed
- Delivery: Not started
- UI: library API — `kind: "product"`
- Acceptance:
  - Given a price of 49.90 EUR and locale `en-IE`, when `preview()` runs, then the card and the description both show `€49.90`.
  - Given availability `soldOut`, when `preview()` runs, then both show the sold-out label.
  - Given no price, when `preview()` runs, then no price row appears.
- Traces: ENT-001, ENT-005, API-001, CMP-002

#### FR-009 — Event preset

The system shall provide an `event` preset for something at a set time.

- Priority: Must
- Rationale: Date and place decide whether a reader opens it.
- Source: Approved scope, 2026-12-27
- Verification: Test
- Status: Proposed
- Delivery: Not started
- UI: library API — `kind: "event"`
- Acceptance:
  - Given a start time and an IANA time zone, when `preview()` runs, then the description shows the local date and time with the zone name.
  - Given status `cancelled`, when `preview()` runs, then the title starts with the cancelled label.
- Traces: ENT-001, ENT-005, API-001, CMP-002

#### FR-010 — Video preset

The system shall provide a `video` preset for a page about one video.

- Priority: Must
- Rationale: Discord and Messages can play a direct video file in place.
- Source: Approved scope, 2026-12-27
- Verification: Test
- Status: Proposed
- Delivery: Not started
- UI: library API — `kind: "video"`
- Acceptance:
  - Given a direct mp4 file, when the card is built, then the video is the gallery item.
  - Given only a poster image, when the card is built, then the poster is the gallery item and no video tag is written.
- Traces: ENT-001, ENT-002, ENT-005, API-001, CMP-002

#### FR-011 — Profile preset

The system shall provide a `profile` preset for a person, team or account.

- Priority: Must
- Rationale: Profile pictures are square and need the small layout.
- Source: Approved scope, 2026-12-27
- Verification: Test
- Status: Proposed
- Delivery: Not started
- UI: library API — `kind: "profile"`
- Acceptance:
  - Given a handle and an avatar, when the card is built, then the header reads `**Name** @handle` beside the avatar.
  - Given a profile, when tags are written, then `twitter:card` is `summary`.
- Traces: ENT-001, ENT-005, API-001, CMP-002

#### 3.1.3 Discord card

#### FR-012 — One reference layout

The system shall build every preset card in the part order header, title, text, details, media, actions, footer.

- Priority: Must
- Rationale: One order makes every card look like the same family, as in Linky's own cards.
- Source: Approved scope, 2026-12-27
- Verification: Test
- Status: Proposed
- Delivery: Not started
- UI: Discord — message card
- Acceptance:
  - Given any preset with all fields filled, when the card is built, then the parts appear in that order inside one container.
  - Given a part with no content, when the card is built, then that part adds no component.
- Traces: ENT-009, API-001, CMP-003

#### FR-013 — Card fits the size limit

The system shall shorten a card that exceeds the Discord limits in the fixed order of DATA_CONTRACTS §3 ENT-009.

- Priority: Must
- Rationale: Discord drops an oversized card without telling the site (rule `discord.card.bytes`).
- Source: Proposed default (derived from the Discord rule)
- Verification: Test
- Status: Proposed
- Delivery: Not started
- UI: Discord — message card
- Acceptance:
  - Given a 5,000-character description, when the card is built, then the payload is at most 3,000 bytes and still holds the title and link.
  - Given a shortened card, when `preview()` returns, then a `warning` issue names the part that was cut.
- Traces: ENT-009, ENT-010, API-001, CMP-003

#### FR-014 — No invalid card

The system shall leave the card out when the payload still breaks a Discord rule after shortening.

- Priority: Must
- Rationale: Some invalid cards remove the preview completely; plain tags still give one.
- Source: Proposed default (derived from the Discord rule)
- Verification: Test
- Status: Proposed
- Delivery: Not started
- UI: Discord — standard preview
- Acceptance:
  - Given a title that alone exceeds the limit, when `preview()` runs, then the HTML holds the standard tags, no card, and an `error` issue.
- Traces: ENT-009, ENT-010, API-001, CMP-003

#### FR-015 — Text shows as written

The system shall escape Discord formatting characters in every text field that comes from the input.

- Priority: Must
- Rationale: User names and titles contain `*`, `_`, `<` and links.
- Source: Proposed default (derived from the Discord rule)
- Verification: Test
- Status: Proposed
- Delivery: Not started
- UI: Discord — message card
- Acceptance:
  - Given the title `**x** <@1> [a](b)`, when the card is built, then Discord formatting in it is escaped.
  - Given a description, when the input sets `descriptionFormat: "markdown"`, then its formatting is kept.
- Traces: ENT-001, ENT-009, API-001, CMP-003

#### FR-016 — Link buttons

The system shall show the input actions as link buttons, five at most.

- Priority: Should
- Rationale: Discord allows link buttons only in link previews.
- Source: Approved scope, 2026-12-27
- Verification: Test
- Status: Proposed
- Delivery: Not started
- UI: Discord — message card
- Acceptance:
  - Given two actions, when the card is built, then one row holds two link buttons.
  - Given a label over 80 characters, when the card is built, then the label is cut to 80 and a `warning` issue is returned.
  - Given an action URL over 512 characters, when the card is built, then that button is left out with a `warning` issue.
- Traces: ENT-004, ENT-009, API-001, CMP-003

#### 3.1.4 Standard tags (WhatsApp, iMessage, Slack, Facebook, LinkedIn, X and others)

#### FR-017 — Standard tag set

The system shall write the standard tag set of ENT-008 for every preview that has a usable `url` plus title.

- Priority: Must
- Rationale: Every other app reads these tags, and Discord falls back to them.
- Source: Approved scope, 2026-12-27
- Verification: Test
- Status: Proposed
- Delivery: Not started
- UI: chat apps — standard preview
- Acceptance:
  - Given a full input, when `preview()` runs, then `og:title`, `og:description`, `og:url`, `og:type`, `og:site_name`, `og:image` with its size plus alt text, and `twitter:card` are present once each.
  - Given a site name, when tags are written, then `og:title` does not contain it unless the input title does.
- Traces: ENT-008, API-001, CMP-004

#### FR-018 — Hard limits of the standard preview

The system shall keep every tag value inside the hard limits of the standard Discord preview.

- Priority: Must
- Rationale: An overlong site name, alt text or URL removes the whole preview.
- Source: Proposed default (derived from the Discord rule)
- Verification: Test
- Status: Proposed
- Delivery: Not started
- UI: chat apps — standard preview
- Acceptance:
  - Given a site name of 300 characters, when tags are written, then it is cut to 256.
  - Given alt text of 5,000 characters, when tags are written, then it is cut to 4,096.
  - Given an image URL of 2,100 characters, when tags are written, then the image tag is left out with a `warning` issue.
- Traces: ENT-008, ENT-010, API-001, CMP-004

#### FR-019 — Large or small picture

The system shall choose `summary_large_image` for wide pictures, or `summary` for square ones.

- Priority: Must
- Rationale: A square avatar stretched wide looks broken.
- Source: Proposed default (TBD-012)
- Verification: Test
- Status: Proposed
- Delivery: Not started
- UI: chat apps — standard preview
- Acceptance:
  - Given an image with width ÷ height of 1.5 or more, when tags are written, then `twitter:card` is `summary_large_image`.
  - Given a ratio under 1.5, when tags are written, then it is `summary`.
  - Given unknown dimensions, when tags are written, then profile uses `summary` and every other kind uses `summary_large_image`.
- Traces: ENT-002, ENT-008, API-001, CMP-004

#### FR-020 — Clean link

The system shall write `og:url` without its fragment or known tracking parameters.

- Priority: Must
- Rationale: WhatsApp and Facebook ask for the plain, canonical address.
- Source: Approved scope, 2026-12-27
- Verification: Test
- Status: Proposed
- Delivery: Not started
- UI: none (system-only)
- Acceptance:
  - Given `https://a.example/x?id=1&utm_source=y#z`, when tags are written, then `og:url` is `https://a.example/x?id=1`.
  - Given a parameter that is not in the tracking list, when tags are written, then it is kept.
- Traces: ENT-008, API-001, CMP-004

#### FR-021 — Direct video

The system shall write `og:video` tags when the input has a direct video file.

- Priority: Should
- Rationale: Messages and Discord play such a file in place.
- Source: Approved scope, 2026-12-27
- Verification: Test
- Status: Proposed
- Delivery: Not started
- UI: chat apps — standard preview
- Acceptance:
  - Given an mp4 file with its size, when tags are written, then `og:video`, its type, width and height are present beside `og:image`.
- Traces: ENT-002, ENT-008, API-001, CMP-004

#### 3.1.5 Easy customization

#### FR-022 — Choose the parts

The system shall let the developer hide or reorder card parts by name.

- Priority: Should
- Rationale: Changes the look without any knowledge of Discord components.
- Source: User idea message, 2026-12-27
- Verification: Test
- Status: Proposed
- Delivery: Not started
- UI: library API — `card.parts`
- Acceptance:
  - Given `parts: ["title","media"]`, when the card is built, then only those two parts appear, in that order.
  - Given an unknown part name, when `preview()` runs, then it is skipped with a `warning` issue.
- Traces: ENT-006, ENT-009, API-001, CMP-003

#### FR-023 — Change the words

The system shall let the developer replace each built-in label.

- Priority: Should
- Rationale: Sites are not all in English.
- Source: Proposed default (TBD-011)
- Verification: Test
- Status: Proposed
- Delivery: Not started
- UI: library API — `labels`
- Acceptance:
  - Given `labels: { soldOut: "Ausverkauft" }`, when a sold-out product is built, then that word appears in the card and in the description.
  - Given no labels, when `preview()` runs, then the English defaults are used.
- Traces: ENT-006, API-002, CMP-002

#### FR-024 — Bring your own card

The system shall accept a complete Discord payload in place of the preset card.

- Priority: Could
- Rationale: Escape hatch for a layout that the parts cannot make.
- Source: User idea message, 2026-12-27
- Verification: Test
- Status: Proposed
- Delivery: Not started
- UI: library API — `card.payload`
- Acceptance:
  - Given a valid payload, when `preview()` runs, then it is written unchanged.
  - Given an invalid payload, when `preview()` runs, then FR-014 applies.
- Traces: ENT-009, API-001, CMP-003

#### 3.1.6 Works with any site or app

#### FR-025 — HTML string

The system shall return the preview as an HTML string that can be placed in `<head>` unchanged.

- Priority: Must
- Rationale: Works with every server and template language that JavaScript runs in.
- Source: User idea message, 2026-12-27
- Verification: Test
- Status: Proposed
- Delivery: Not started
- UI: library API — `html`
- Acceptance:
  - Given any input, when `html` is parsed by an HTML parser inside `<head>`, then no element closes the head early.
- Traces: ENT-007, API-001, CMP-005

#### FR-026 — Tag list

The system shall return the same preview as a list of plain tag objects.

- Priority: Must
- Rationale: Head managers (unhead for Vue, Nuxt or Svelte, for example) take data, not strings.
- Source: User idea message, 2026-12-27
- Verification: Test
- Status: Proposed
- Delivery: Not started
- UI: library API — `tags`
- Acceptance:
  - Given any output, when `tags` is serialized by the library, then the result equals `html`.
- Traces: ENT-007, ENT-008, API-001, API-003, CMP-005

#### FR-027 — React component

The system shall provide a React component that renders the preview on the server.

- Priority: Should
- Rationale: Most used UI library; the card script must come from the server.
- Source: User idea message, 2026-12-27
- Verification: Test
- Status: Proposed
- Delivery: Not started
- UI: library API — `<LinkPreview>`
- Acceptance:
  - Given React 19 server rendering, when the component renders, then the HTML has the same tags as `tags`.
- Traces: ENT-007, API-008, CMP-010

#### FR-028 — Next.js adapter

The system shall convert a preview into a Next.js metadata object.

- Priority: Should
- Rationale: Next.js owns the head of its pages.
- Source: User idea message, 2026-12-27
- Verification: Test
- Status: Proposed
- Delivery: Not started
- UI: library API — `toNextMetadata()`
- Acceptance:
  - Given an App Router page that uses the adapter plus the card component, when the built page is fetched without JavaScript, then `linkylib check` reports no errors.
- Traces: ENT-007, API-009, CMP-010

#### FR-029 — Any other language

The system shall provide a `render` command that reads PreviewInput JSON, then prints the HTML.

- Priority: Should
- Rationale: Python, PHP, Ruby or Go sites can use it at build or save time before native ports exist.
- Source: Proposed default (TBD-010)
- Verification: Test
- Status: Proposed
- Delivery: Not started
- UI: command line — `linkylib render`
- Acceptance:
  - Given valid JSON on standard input, when `linkylib render` runs, then the HTML is printed with exit code 0.
  - Given JSON that breaks the schema, when it runs, then the first problem goes to standard error with exit code 2.
- Traces: ENT-001, API-006, CMP-008

#### FR-030 — Tested examples

The project shall hold one runnable example per supported set-up listed in IR-006.

- Priority: Should
- Rationale: "Compatible" has to be shown, not promised.
- Source: User idea message, 2026-12-27
- Verification: Test
- Status: Proposed
- Delivery: Not started
- UI: documentation — examples
- Acceptance:
  - Given each example, when CI builds and serves it, then `linkylib check` reports no errors for its page.
- Traces: API-005, CMP-011

#### FR-031 — Mobile guide

The documentation shall explain how an iOS, Android or cross-platform app shares a web link whose server uses the library.

- Priority: Must
- Rationale: A mobile app has no page of its own; the preview comes from the link.
- Source: Approved scope, 2026-12-27
- Verification: Inspection
- Status: Proposed
- Delivery: Not started
- UI: documentation — Mobile apps
- Acceptance:
  - Given the guide, when read, then it has one share example each for iOS and Android, and states that an app without a web page for the content cannot get a preview.
- Traces: CMP-011

#### 3.1.7 Checker

#### FR-032 — Check a link

The system shall provide a `check <url>` command that tests the page against the published rules of each chat app.

- Priority: Must
- Rationale: Chat apps drop bad previews without an error message.
- Source: Approved scope, 2026-12-27
- Verification: Test
- Status: Proposed
- Delivery: Not started
- UI: command line — `linkylib check`
- Acceptance:
  - Given a correct page, when `check` runs, then each platform with rules shows `ok`.
  - Given a page that returns 404, when `check` runs, then one `error` finding names the status.
- Traces: ENT-011, API-005, CMP-007, CMP-008

#### FR-033 — Findings explain themselves

Each finding shall show the affected app, the measured value, the limit, one fix, plus the source link of the rule.

- Priority: Must
- Rationale: The user is not expected to know embed rules.
- Source: Approved scope, 2026-12-27
- Verification: Test
- Status: Proposed
- Delivery: Not started
- UI: command line — finding rows
- Acceptance:
  - Given a 1.2 MB image, when `check` runs, then the WhatsApp finding shows `1.2 MB`, `limit 600 KB`, a fix, and the WhatsApp documentation link.
  - Given two images that fail the same rule, when `check` runs, then each finding names its image URL.
- Traces: ENT-010, ENT-012, API-005, CMP-006, CMP-007

#### FR-034 — Tags added too late

The system shall report an `error` when the HTML sent by the server has no `og:title`.

- Priority: Must
- Rationale: Chat apps do not run JavaScript.
- Source: Approved scope, 2026-12-27
- Verification: Test
- Status: Proposed
- Delivery: Not started
- UI: command line — finding rows
- Acceptance:
  - Given a page that adds its tags with JavaScript, when `check` runs, then the finding says that the server HTML has no preview tags and that tags added in the browser are not seen.
- Traces: ENT-010, API-005, CMP-007

#### FR-035 — Picture check

The system shall measure the type, byte size and pixel size of every preview picture.

- Priority: Must
- Rationale: Most broken WhatsApp previews are picture problems.
- Source: Approved scope, 2026-12-27
- Verification: Test
- Status: Proposed
- Delivery: Not started
- UI: command line — finding rows
- Acceptance:
  - Given png, jpeg, gif, webp and avif files, when measured, then the sizes match the known fixtures.
  - Given a picture that cannot be read, when measured, then the result is `not checked` with the reason, never `ok`.
- Traces: ENT-002, ENT-010, API-005, CMP-007

#### FR-036 — Honest result

The checker shall mark a platform without published rules as `not checked`.

- Priority: Must
- Rationale: A pass must not claim more than was tested.
- Source: Proposed default (derived from the output-claim rules)
- Verification: Test
- Status: Proposed
- Delivery: Not started
- UI: command line — platform rows
- Acceptance:
  - Given any page, when `check` runs, then a platform with no rule in ENT-012 shows `not checked`.
  - Given any result, when printed, then the last line says that it is based on published rules, not on a real post.
- Traces: ENT-011, ENT-012, API-005, CMP-007

#### FR-037 — Exit codes

The `check` command shall exit with 0 for no errors, 1 for at least one error, or 2 when the check could not run.

- Priority: Must
- Rationale: Lets a build fail on a broken preview.
- Source: Approved scope, 2026-12-27
- Verification: Test
- Status: Proposed
- Delivery: Not started
- UI: command line — exit code
- Acceptance:
  - Given only warnings, when `check` ends, then the code is 0, or 1 with `--strict`.
  - Given an unreachable host, when `check` ends, then the code is 2.
- Traces: ENT-011, API-005, CMP-008

#### FR-038 — Machine-readable result

The `check` command shall print a CheckReport as JSON when `--json` is given.

- Priority: Should
- Rationale: For CI and editors.
- Source: Proposed default (derived from FR-037)
- Verification: Test
- Status: Proposed
- Delivery: Not started
- UI: command line — `--json`
- Acceptance:
  - Given `--json`, when `check` ends, then standard output is one valid CheckReport with nothing else.
- Traces: ENT-011, API-005, CMP-008

#### FR-039 — Check files

The `check` command shall accept a local HTML file or standard input together with `--url`.

- Priority: Should
- Rationale: Tests a build before it is public.
- Source: Proposed default (derived from FR-032)
- Verification: Test
- Status: Proposed
- Delivery: Not started
- UI: command line — `--url`
- Acceptance:
  - Given a built HTML file, when `check` runs, then page rules run on the file, and rules about status, redirects and time show `not checked`.
- Traces: ENT-011, API-005, CMP-008

#### FR-040 — Check inside a test

The system shall provide a `checkHtml` function that applies the page rules to an HTML string without network access.

- Priority: Should
- Rationale: Lets a site keep previews correct in its own unit tests.
- Source: Proposed default (ADR-006)
- Verification: Test
- Status: Proposed
- Delivery: Not started
- UI: library API — `checkHtml()`
- Acceptance:
  - Given a page with no `og:image`, when `checkHtml` runs, then the report has that finding and no request is made.
- Traces: ENT-011, API-004, CMP-007

#### 3.1.8 Share helper

#### FR-041 — Share the clean link

The system shall provide a browser function that opens the system share menu with the clean link of the page.

- Priority: Should
- Rationale: People often copy an address full of tracking parameters.
- Source: Approved scope, 2026-12-27
- Verification: Test
- Status: Proposed
- Delivery: Not started
- UI: web — share button
- Acceptance:
  - Given a page with a canonical link, when `share()` runs after a click, then the share menu receives that link.
  - Given no canonical link, when `share()` runs, then it receives the page address cleaned as in FR-020.
- Traces: ENT-013, API-007, CMP-009

#### FR-042 — Copy when there is no share menu

The share function shall copy the clean link when the browser has no share menu.

- Priority: Should
- Rationale: Several desktop browsers have none.
- Source: Approved scope, 2026-12-27
- Verification: Test
- Status: Proposed
- Delivery: Not started
- UI: web — share button
- Acceptance:
  - Given no `navigator.share`, when `share()` runs, then the link is on the clipboard and the result is `copied`.
  - Given the clipboard is refused, when `share()` runs, then the result is `failed` and nothing is thrown.
- Traces: ENT-013, API-007, CMP-009

#### FR-043 — Attach to a button

The system shall connect the share function to a button that the site already has.

- Priority: Should
- Rationale: Keeps the look of the site.
- Source: Approved scope, 2026-12-27
- Verification: Test
- Status: Proposed
- Delivery: Not started
- UI: web — share button
- Acceptance:
  - Given a connected button, when the link was copied, then a status message is announced to screen readers for that button.
  - Given the share menu was closed by the user, when `share()` ends, then no error message appears.
- Traces: ENT-013, API-007, CMP-009

#### 3.1.9 Demo

#### FR-044 — Public demo

The project shall publish one demo page per finished preset at a public address.

- Priority: Must
- Rationale: A preview can only be judged in the real apps, which need a public link.
- Source: Approved scope, 2026-12-27
- Verification: Demonstration
- Status: Proposed
- Delivery: Not started
- UI: web — demo pages
- Acceptance:
  - Given the match demo link, when posted in Discord, WhatsApp, Messages and Slack, then each shows title, text and picture, and Discord shows the card.
  - Given the demo, when read, then all people, teams and results in it are invented.
- Traces: API-001, CMP-011

### 3.2 Performance requirements

#### NFR-001 — Performance: build time

`preview()` shall finish within 2 ms at the 95th percentile.

- Priority: Should
- Rationale: Runs on every page request.
- Source: Proposed default (TBD-004)
- Verification: Test
- Measure: p95 ≤ 2 ms over 10,000 calls with the largest fixture, Node 24, CI Linux runner, after 1,000 warm-up calls
- Status: Proposed
- Delivery: Not started
- Traces: CMP-001

#### NFR-002 — Performance: core size

The core entry point shall stay at or below 12 KB.

- Priority: Should
- Rationale: Edge platforms limit script size.
- Source: Proposed default (TBD-004)
- Verification: Test
- Measure: minified plus gzip size of the `linkylib` entry with everything it imports
- Status: Proposed
- Delivery: Not started
- Traces: CMP-001

#### NFR-003 — Performance: share size

The share entry point shall stay at or below 2 KB.

- Priority: Should
- Rationale: It is the only part sent to browsers.
- Source: Proposed default (TBD-004)
- Verification: Test
- Measure: minified plus gzip size of `linkylib/share`
- Status: Proposed
- Delivery: Not started
- Traces: CMP-009

#### NFR-004 — Performance: check time

The `check` command shall end within 15 s.

- Priority: Should
- Rationale: Discord gives up after 10 s in total.
- Source: Proposed default (TBD-004)
- Verification: Test
- Measure: wall time against a server that never answers; page plus pictures share one 10 s budget
- Status: Proposed
- Delivery: Not started
- Traces: CMP-007

### 3.3 Usability requirements

#### NFR-005 — Usability: first preview without embed knowledge

A web developer new to link previews shall reach a page with no `check` errors within 10 minutes, using the README only.

- Priority: Must
- Rationale: This is the promise of the product.
- Source: User idea message, 2026-12-27
- Verification: Demonstration
- Measure: 3 of 3 test developers succeed; the README example has at most 10 lines of code. Numbers proposed (TBD-004)
- Status: Proposed
- Delivery: Not started
- Traces: CMP-011

#### NFR-006 — Usability: accessibility

The share button behaviour and the demo pages shall meet WCAG 2.2 level AA.

- Priority: Must
- Rationale: Default accessibility target.
- Source: Proposed default (WCAG default)
- Verification: Test
- Measure: 0 axe violations; keyboard-only and screen-reader pass of the copy message
- Status: Proposed
- Delivery: Not started
- Traces: CMP-009, CMP-011

### 3.4 Interface requirements

#### IR-001 — Discord card

The card shall be written as an inline `discord:component-embed` JSON script that obeys §7.1 of DATA_CONTRACTS.

- Priority: Must
- Rationale: Approved Discord output.
- Source: Approved scope, 2026-12-27
- Verification: Test
- Status: Proposed
- Delivery: Not started
- Traces: ENT-009, CMP-003

#### IR-002 — Standard tags

Standard tags shall use `property` for `og:` names, or `name` for `twitter:` and `theme-color`.

- Priority: Must
- Rationale: Matches the Open Graph protocol and card conventions.
- Source: Approved scope, 2026-12-27
- Verification: Test
- Status: Proposed
- Delivery: Not started
- Traces: ENT-008, CMP-004

#### IR-003 — Command line

The commands shall follow API-005 plus API-006.

- Priority: Must
- Rationale: Approved checker.
- Source: Approved scope, 2026-12-27
- Verification: Test
- Status: Proposed
- Delivery: Not started
- Traces: API-005, API-006, CMP-008

#### IR-004 — Input schema

The package shall ship a JSON Schema of PreviewInput that accepts the same objects as the TypeScript type.

- Priority: Should
- Rationale: Base for other languages and editors.
- Source: Proposed default (TBD-010)
- Verification: Test
- Status: Proposed
- Delivery: Not started
- Traces: ENT-001, API-010, CMP-001

#### IR-005 — Web Share

The share helper shall call `navigator.share` only inside a user action.

- Priority: Should
- Rationale: Browsers refuse it otherwise.
- Source: Approved scope, 2026-12-27
- Verification: Test
- Status: Proposed
- Delivery: Not started
- Traces: API-007, CMP-009

#### IR-006 — Supported set-ups

The release shall support Node 22, 24 and 26, Bun, Deno, Cloudflare Workers, plus the set-ups Next.js, Astro, SvelteKit, Nuxt, Express, Hono and a static HTML build.

- Priority: Must
- Rationale: The user asked for broad compatibility; this list makes it testable.
- Source: Proposed default (TBD-010)
- Verification: Test
- Status: Proposed
- Delivery: Not started
- Traces: API-001, CMP-011

### 3.5 Logical database requirements

No database and no stored data. The library works on values in memory: ENT-001 to ENT-013. The rule table ENT-012 ships inside the package.

### 3.6 Design constraints

#### CON-001 — Server side

Preview tags shall be produced where the HTML is produced (server or build), never in the browser.

- Priority: Must
- Rationale: Chat apps do not run JavaScript.
- Source: Approved scope, 2026-12-27
- Verification: Inspection
- Status: Proposed
- Delivery: Not started
- Traces: CMP-005

#### CON-002 — Same page for everyone

The library shall not vary its output by requesting app.

- Priority: Must
- Rationale: Apple asks for the same metadata for every user agent, and shared caches would mix versions.
- Source: Approved scope, 2026-12-27
- Verification: Test
- Status: Proposed
- Delivery: Not started
- Traces: CMP-001

#### CON-003 — No share-target detection

The library shall not claim to know which app the user picked in a browser share menu.

- Priority: Must
- Rationale: Browsers hide the choice on purpose.
- Source: Approved scope, 2026-12-27
- Verification: Inspection
- Status: Proposed
- Delivery: Not started
- Traces: CMP-009

#### CON-004 — No hosted service

The first release shall need no server run by the project, at 0 USD per month.

- Priority: Must
- Rationale: Free library that one person maintains.
- Source: Approved scope, 2026-12-27
- Verification: Inspection
- Status: Proposed
- Delivery: Not started
- Traces: CMP-012

#### CON-005 — Separate product

The library shall live in its own repository without importing Linky code.

- Priority: Must
- Rationale: Linky is a bot; this is a package that others install.
- Source: Approved scope, 2026-12-27
- Verification: Inspection
- Status: Proposed
- Delivery: Not started
- Traces: CMP-012

#### CON-006 — Free licence

The package shall be published under a permissive open-source licence.

- Priority: Must
- Rationale: The user wants a free library; the exact licence is TBD-001.
- Source: User idea message, 2026-12-27
- Verification: Inspection
- Status: Proposed
- Delivery: Not started
- Traces: CMP-012

#### CON-007 — TypeScript

The library shall be written in TypeScript as one npm package.

- Priority: Must
- Rationale: Approved: any JavaScript server first, other languages later.
- Source: Approved scope, 2026-12-27
- Verification: Inspection
- Status: Proposed
- Delivery: Not started
- Traces: CMP-001

### 3.7 Software system attributes

#### 3.7.1 Reliability

#### NFR-007 — Reliability: valid cards

Every card that the presets write shall satisfy all Discord card rules in ENT-012.

- Priority: Must
- Rationale: An invalid card can remove the preview completely.
- Source: Proposed default (derived from the Discord rule)
- Verification: Test
- Measure: 0 invalid cards in 10,000 generated inputs per kind, judged by the rule table and by `discord-component-embed` as a second opinion
- Status: Proposed
- Delivery: Not started
- Traces: CMP-003

#### 3.7.2 Availability

No requirement: nothing is hosted (CON-004). A site keeps working when npm or the demo is down.

#### 3.7.3 Security

#### NFR-008 — Security: no injection

Input text shall never create an element, attribute or script outside its own tag value.

- Priority: Must
- Rationale: Titles and names often come from strangers.
- Source: Proposed default (OWASP output encoding)
- Verification: Test
- Measure: 0 escapes in 10,000 generated inputs plus the fixed cases `</script>`, `"><img onerror=…>`, `<!--` and U+2028
- Status: Proposed
- Delivery: Not started
- Traces: CMP-005

#### NFR-009 — Security: safe links

Output links shall use the http or https scheme only.

- Priority: Must
- Rationale: Stops `javascript:` or `data:` links from input.
- Source: Proposed default (OWASP output encoding)
- Verification: Test
- Measure: every URL field rejects other schemes, embedded credentials and control characters
- Status: Proposed
- Delivery: Not started
- Traces: CMP-001

#### NFR-010 — Security: bounded fetch

The `check` command shall read at most 5 MB per page, 10 MB per picture, and follow at most 5 redirects.

- Priority: Must
- Rationale: The target is not under our control.
- Source: Proposed default (TBD-004)
- Verification: Test
- Measure: a server that sends endless data or redirects ends with a finding, inside the NFR-004 time
- Status: Proposed
- Delivery: Not started
- Traces: CMP-007

#### NFR-011 — Security: supply chain

The published package shall have no runtime dependencies.

- Priority: Must
- Rationale: A package in the page head is an attractive target; fewer parts, less upkeep.
- Source: Proposed default (ADR-002)
- Verification: Inspection
- Measure: `dependencies` is empty; React and Next.js are optional peers; each release is published from CI with npm provenance; bundled parts are listed with their licences
- Status: Proposed
- Delivery: Not started
- Traces: CMP-012

#### 3.7.4 Maintainability

#### NFR-012 — Maintainability: rules stay current

Every platform rule shall have been compared with its source within the last 90 days at each release.

- Priority: Must
- Rationale: Discord states that its format may change.
- Source: Approved scope, 2026-12-27
- Verification: Inspection
- Measure: `verifiedOn` ≤ 90 days old for each ENT-012 row; a weekly job opens one issue when a source page changes
- Status: Proposed
- Delivery: Not started
- Traces: CMP-006, CMP-012

#### NFR-013 — Maintainability: tests

The test suite shall cover at least 90 % of branches in the core, encoders and checker.

- Priority: Should
- Rationale: Small package, high reuse.
- Source: Proposed default (TBD-004)
- Verification: Test
- Measure: branch coverage in CI; the whole suite ends within 60 s
- Status: Proposed
- Delivery: Not started
- Traces: CMP-012

#### 3.7.5 Portability

#### NFR-014 — Portability: runtimes

The core shall run unchanged on every runtime listed in IR-006.

- Priority: Must
- Rationale: "Compatible with all forms of implementation."
- Source: User idea message, 2026-12-27
- Verification: Test
- Measure: the same golden files pass on each runtime in CI; the core imports nothing from `node:`
- Status: Proposed
- Delivery: Not started
- Traces: CMP-001

#### NFR-015 — Portability: module formats

The package shall load with `import` as well as with `require` on supported Node versions.

- Priority: Must
- Rationale: Older code bases still use `require`.
- Source: User idea message, 2026-12-27
- Verification: Test
- Measure: `publint` plus `@arethetypeswrong/cli` report 0 problems; both load tests pass
- Status: Proposed
- Delivery: Not started
- Traces: CMP-012

#### 3.7.6 Privacy and compliance

#### NFR-016 — Privacy: no data leaves the site

The core and the share helper shall make no network request.

- Priority: Must
- Rationale: A free library must not collect anything.
- Source: Proposed default (privacy default)
- Verification: Test
- Measure: tests fail on any `fetch` or socket use; `check` contacts only the given URL and its pictures
- Status: Proposed
- Delivery: Not started
- Traces: CMP-001, CMP-009

#### 3.7.7 Observability

#### NFR-017 — Observability: stable codes

Every issue and finding shall carry a stable code from DATA_CONTRACTS §5.

- Priority: Must
- Rationale: Lets sites log or mute one problem.
- Source: Proposed default (derived from FR-003)
- Verification: Test
- Measure: a snapshot test fails when a code is renamed or removed without a major version
- Status: Proposed
- Delivery: Not started
- Traces: CMP-006

### 3.8 Supporting information

Not binding. The API shape is set in DATA_CONTRACTS.md §4.

**What a site writes**

```ts
import { createLinky } from 'linkylib';

const linky = createLinky({ siteName: 'Sunday Dimes', accentColor: '#F59E0B' });

const { html } = linky.preview({
  kind: 'match',
  url: 'https://dimes.example/r/8412',
  participants: [{ name: 'Maya Chen', score: '112.4' }],
  status: 'Final',
  stats: [
    { label: 'Completions', value: '18/24' },
    { label: 'Yards', value: '263' },
  ],
  image: { url: 'https://dimes.example/r/8412.png', width: 1200, height: 630, alt: 'Result card' },
});
// put `html` inside <head>
```

**What people see**

| App                       | Result                                                                                                                     |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Discord                   | A card: site and kind, large title "Maya Chen: 112.4", stat rows, the picture, a "View" button if given, a small last line |
| WhatsApp, iMessage, Slack | Picture, "Maya Chen: 112.4", and (where the app shows text) "Final · Completions 18/24 · Yards 263"                        |

**The Discord payload for that page** (392 of 3,000 bytes)

```json
{
  "component": {
    "type": 17,
    "accent_color": 16096779,
    "components": [
      {
        "type": 10,
        "content": "**Sunday Dimes** [Match result](https://dimes.example/r/8412)"
      },
      {
        "type": 10,
        "content": "### Maya Chen: 112.4"
      },
      {
        "type": 10,
        "content": "**Completions** 18/24\n**Yards** 263"
      },
      {
        "type": 12,
        "items": [
          {
            "media": {
              "url": "https://dimes.example/r/8412.png"
            },
            "description": "Result card"
          }
        ]
      },
      {
        "type": 10,
        "content": "-# Final"
      }
    ]
  }
}
```

**What the checker prints**

```
linkylib check https://dimes.example/r/8412

Discord     ok
WhatsApp    1 error
  image.bytes  https://dimes.example/r/8412.png is 1.2 MB, limit 600 KB
               Fix: save it as JPEG or WebP, or make it smaller.
               Rule: https://developers.facebook.com/documentation/…/link-previews/
iMessage    ok
Slack       ok
Telegram    not checked (no published rules)

1 error, 0 warnings. Based on published rules, not on a real post.
```

## 4. Verification

| Class              | Approach                                                                        | Environment                                                            |
| ------------------ | ------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| Presets, encoders  | Golden files per kind, plus generated inputs (property tests)                   | Every runtime in IR-006                                                |
| Card validity      | Own rule table, second opinion from `discord-component-embed` (R10)             | CI                                                                     |
| Checker            | A local server that serves good pages plus one page per planted fault           | CI                                                                     |
| Adapters, examples | Build each example, serve it, run `check` on it                                 | CI                                                                     |
| Share helper       | Real browsers: Chromium, Firefox, WebKit                                        | CI                                                                     |
| Real chat apps     | Post the demo links, compare with FR-044; Discord's embed debugger for the card | By hand before each minor release, with the owner's accounts (TBD-014) |
| Performance, size  | Benchmark plus size gate                                                        | CI                                                                     |

## 5. Appendices

### 5.1 Traceability matrix

| Req     | Priority | Delivery    | Entities                  | APIs / Events    | Components       | Verification  |
| ------- | -------- | ----------- | ------------------------- | ---------------- | ---------------- | ------------- |
| FR-001  | Must     | Not started | ENT-001, ENT-007          | API-001          | CMP-001          | Test          |
| FR-002  | Must     | Not started | ENT-001, ENT-006          | API-002          | CMP-001          | Test          |
| FR-003  | Must     | Not started | ENT-007, ENT-010          | API-001          | CMP-001          | Test          |
| FR-004  | Should   | Not started | ENT-006, ENT-010          | API-002          | CMP-001          | Test          |
| FR-005  | Must     | Not started | ENT-001, ENT-005          | API-001          | CMP-002          | Test          |
| FR-006  | Must     | Not started | ENT-001, ENT-005          | API-001          | CMP-002          | Test          |
| FR-007  | Must     | Not started | ENT-001, ENT-003, ENT-005 | API-001          | CMP-002          | Test          |
| FR-008  | Must     | Not started | ENT-001, ENT-005          | API-001          | CMP-002          | Test          |
| FR-009  | Must     | Not started | ENT-001, ENT-005          | API-001          | CMP-002          | Test          |
| FR-010  | Must     | Not started | ENT-001, ENT-002, ENT-005 | API-001          | CMP-002          | Test          |
| FR-011  | Must     | Not started | ENT-001, ENT-005          | API-001          | CMP-002          | Test          |
| FR-012  | Must     | Not started | ENT-009                   | API-001          | CMP-003          | Test          |
| FR-013  | Must     | Not started | ENT-009, ENT-010          | API-001          | CMP-003          | Test          |
| FR-014  | Must     | Not started | ENT-009, ENT-010          | API-001          | CMP-003          | Test          |
| FR-015  | Must     | Not started | ENT-001, ENT-009          | API-001          | CMP-003          | Test          |
| FR-016  | Should   | Not started | ENT-004, ENT-009          | API-001          | CMP-003          | Test          |
| FR-017  | Must     | Not started | ENT-008                   | API-001          | CMP-004          | Test          |
| FR-018  | Must     | Not started | ENT-008, ENT-010          | API-001          | CMP-004          | Test          |
| FR-019  | Must     | Not started | ENT-002, ENT-008          | API-001          | CMP-004          | Test          |
| FR-020  | Must     | Not started | ENT-008                   | API-001          | CMP-004          | Test          |
| FR-021  | Should   | Not started | ENT-002, ENT-008          | API-001          | CMP-004          | Test          |
| FR-022  | Should   | Not started | ENT-006, ENT-009          | API-001          | CMP-003          | Test          |
| FR-023  | Should   | Not started | ENT-006                   | API-002          | CMP-002          | Test          |
| FR-024  | Could    | Not started | ENT-009                   | API-001          | CMP-003          | Test          |
| FR-025  | Must     | Not started | ENT-007                   | API-001          | CMP-005          | Test          |
| FR-026  | Must     | Not started | ENT-007, ENT-008          | API-001, API-003 | CMP-005          | Test          |
| FR-027  | Should   | Not started | ENT-007                   | API-008          | CMP-010          | Test          |
| FR-028  | Should   | Not started | ENT-007                   | API-009          | CMP-010          | Test          |
| FR-029  | Should   | Not started | ENT-001                   | API-006          | CMP-008          | Test          |
| FR-030  | Should   | Not started | —                         | API-005          | CMP-011          | Test          |
| FR-031  | Must     | Not started | —                         | —                | CMP-011          | Inspection    |
| FR-032  | Must     | Not started | ENT-011                   | API-005          | CMP-007, CMP-008 | Test          |
| FR-033  | Must     | Not started | ENT-010, ENT-012          | API-005          | CMP-006, CMP-007 | Test          |
| FR-034  | Must     | Not started | ENT-010                   | API-005          | CMP-007          | Test          |
| FR-035  | Must     | Not started | ENT-002, ENT-010          | API-005          | CMP-007          | Test          |
| FR-036  | Must     | Not started | ENT-011, ENT-012          | API-005          | CMP-007          | Test          |
| FR-037  | Must     | Not started | ENT-011                   | API-005          | CMP-008          | Test          |
| FR-038  | Should   | Not started | ENT-011                   | API-005          | CMP-008          | Test          |
| FR-039  | Should   | Not started | ENT-011                   | API-005          | CMP-008          | Test          |
| FR-040  | Should   | Not started | ENT-011                   | API-004          | CMP-007          | Test          |
| FR-041  | Should   | Not started | ENT-013                   | API-007          | CMP-009          | Test          |
| FR-042  | Should   | Not started | ENT-013                   | API-007          | CMP-009          | Test          |
| FR-043  | Should   | Not started | ENT-013                   | API-007          | CMP-009          | Test          |
| FR-044  | Must     | Not started | —                         | API-001          | CMP-011          | Demonstration |
| NFR-001 | Should   | Not started | —                         | —                | CMP-001          | Test          |
| NFR-002 | Should   | Not started | —                         | —                | CMP-001          | Test          |
| NFR-003 | Should   | Not started | —                         | —                | CMP-009          | Test          |
| NFR-004 | Should   | Not started | —                         | —                | CMP-007          | Test          |
| NFR-005 | Must     | Not started | —                         | —                | CMP-011          | Demonstration |
| NFR-006 | Must     | Not started | —                         | —                | CMP-009, CMP-011 | Test          |
| NFR-007 | Must     | Not started | —                         | —                | CMP-003          | Test          |
| NFR-008 | Must     | Not started | —                         | —                | CMP-005          | Test          |
| NFR-009 | Must     | Not started | —                         | —                | CMP-001          | Test          |
| NFR-010 | Must     | Not started | —                         | —                | CMP-007          | Test          |
| NFR-011 | Must     | Not started | —                         | —                | CMP-012          | Inspection    |
| NFR-012 | Must     | Not started | —                         | —                | CMP-006, CMP-012 | Inspection    |
| NFR-013 | Should   | Not started | —                         | —                | CMP-012          | Test          |
| NFR-014 | Must     | Not started | —                         | —                | CMP-001          | Test          |
| NFR-015 | Must     | Not started | —                         | —                | CMP-012          | Test          |
| NFR-016 | Must     | Not started | —                         | —                | CMP-001, CMP-009 | Test          |
| NFR-017 | Must     | Not started | —                         | —                | CMP-006          | Test          |
| IR-001  | Must     | Not started | ENT-009                   | —                | CMP-003          | Test          |
| IR-002  | Must     | Not started | ENT-008                   | —                | CMP-004          | Test          |
| IR-003  | Must     | Not started | —                         | API-005, API-006 | CMP-008          | Test          |
| IR-004  | Should   | Not started | ENT-001                   | API-010          | CMP-001          | Test          |
| IR-005  | Should   | Not started | —                         | API-007          | CMP-009          | Test          |
| IR-006  | Must     | Not started | —                         | API-001          | CMP-011          | Test          |
| CON-001 | Must     | Not started | —                         | —                | CMP-005          | Inspection    |
| CON-002 | Must     | Not started | —                         | —                | CMP-001          | Test          |
| CON-003 | Must     | Not started | —                         | —                | CMP-009          | Inspection    |
| CON-004 | Must     | Not started | —                         | —                | CMP-012          | Inspection    |
| CON-005 | Must     | Not started | —                         | —                | CMP-012          | Inspection    |
| CON-006 | Must     | Not started | —                         | —                | CMP-012          | Inspection    |
| CON-007 | Must     | Not started | —                         | —                | CMP-001          | Inspection    |

### 5.2 Open issues (TBD)

| TBD     | Question                                                                                           | Assumption used                                                                                                  | Affects                              | Owner   |
| ------- | -------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- | ------------------------------------ | ------- |
| TBD-001 | Which licence?                                                                                     | MIT                                                                                                              | CON-006                              | Owner   |
| TBD-002 | Final name and home?                                                                               | npm name `linkylib` (free on 2026-12-27, not reserved), public repository on the owner's personal GitHub account | CON-005, all docs                    | Owner   |
| TBD-003 | Write our own Discord encoder or build on `discord-component-embed`?                               | Own encoder (ADR-003)                                                                                            | FR-012 to FR-016, NFR-011            | Owner   |
| TBD-004 | Are the proposed numbers right (2 ms, 12 KB, 2 KB, 15 s, 10 minutes, 90 % branches, fetch limits)? | Values as written; re-measure after the pilot                                                                    | NFR-001 to NFR-005, NFR-010, NFR-013 | Owner   |
| TBD-005 | Do Discord time codes (`<t:…:d>`) show in component embeds?                                        | Unverified: use a plain-text date until the pilot has tested it                                                  | FR-007, FR-009, FR-012               | Builder |
| TBD-006 | Does Slack show the extra rows `twitter:label1` and `twitter:data1` for every site?                | Sources disagree: not written in 1.0                                                                             | FR-017                               | Builder |
| TBD-007 | What are the exact rules of X, Telegram, Signal and Teams?                                         | Standard tags only; checker says `not checked`                                                                   | FR-017, FR-036                       | Builder |
| TBD-008 | Where do the demo pages live?                                                                      | GitHub Pages of the repository, free                                                                             | FR-044, CON-004                      | Owner   |
| TBD-009 | Which outside site first, and by when?                                                             | One site not run by the owner, within 90 days of 0.1; without it, 1.0 is reconsidered                            | §1.8                                 | Owner   |
| TBD-010 | Which languages follow JavaScript?                                                                 | `render` command plus JSON Schema first; then Python, then PHP, on request                                       | FR-029, IR-004, IR-006               | Owner   |
| TBD-011 | Built-in languages for labels?                                                                     | English, with replaceable labels                                                                                 | FR-023                               | Owner   |
| TBD-012 | At which picture shape does the large layout start?                                                | Width ÷ height ≥ 1.5                                                                                             | FR-019                               | Builder |
| TBD-013 | Which parameters count as tracking?                                                                | `utm_*`, `fbclid`, `gclid`, `igshid`, `mc_cid`, `mc_eid`; sites can extend the list                              | FR-020, FR-041                       | Builder |
| TBD-014 | Who posts the demo links in the real apps?                                                         | The owner, with their own accounts, before each minor release                                                    | FR-044                               | Owner   |

### 5.3 Acronyms, abbreviations, and definitions

| Term          | Definition                                                                        |
| ------------- | --------------------------------------------------------------------------------- |
| Card          | The Discord layout made of components (text, pictures, buttons), read from a page |
| Chat app      | Any app that turns a link into a preview                                          |
| Kind          | The type of content: match, article, product, event, video, profile               |
| Open Graph    | The common `og:` tags in the head of a page                                       |
| Part          | One named area of the card: header, title, text, details, media, actions, footer  |
| Preview       | What a chat app shows under a link                                                |
| Standard tags | Open Graph tags plus `twitter:` tags                                              |

## Revision history

| Rev | Date                      | Commit | Mode | Summary                                                                                      |
| --- | ------------------------- | ------ | ---- | -------------------------------------------------------------------------------------------- |
| 1   | 2026-12-27T02:27:49-05:00 | —      | INIT | Initial SRS: FR-001–FR-044, NFR-001–NFR-017, IR-001–IR-006, CON-001–CON-007, TBD-001–TBD-014 |
