# Changelog

## 1.0.0-rc.0 (unreleased)

- Added CommonJS entry points and declarations while keeping the same runtime functions and error classes as ESM. The supported Node floor remains 22.12.
- Mapped subpath declarations for legacy TypeScript resolution and removed the ESM-only restriction from the package checks.
- Added tests for rule review notifications, cross-module errors and share responses.

## 0.2.0-rc.1

- Added installation from the built GitHub prerelease and a ten-line example with an offline check. A regression test executes the example and checks the HTML it generates.
- Recorded the runtime, framework and package checks for rc.0. The preview and checker APIs are unchanged.

## 0.2.0-rc.0

This candidate expands the public 0.1.0 match pilot. Real-app acceptance, accessibility checks with assistive technology and the adoption criterion remain open.

### Added

- Generic, article, product, event, video and profile previews. Generic pages can opt out of generated links. Omitting `og:url` still produces WhatsApp and LinkedIn findings.
- Strict setup and validation, button rows, configurable card parts and labels.
- React 19 and Next.js 16 adapters as optional entry points. Server, static framework and local Worker examples accompany the demos.
- JSON and offline checks, `checkHtml`, `render`, a JSON Schema and browser sharing helpers.

### Changed

- Match calls keep their existing signatures. `PreviewInput` is now a discriminated union. Use `MatchInput` for code that reads `participants` without narrowing. Accept object settings as well as booleans for `card`.
- A malformed opponent can no longer create a misleading solo result. Give every participant a name or supply an explicit title. With neither, the result has empty HTML and `title.missing`.
- The checker now detects failed or unsupported media and invalid linked cards. It reports Signal and Teams as `notChecked` alongside X and Telegram. Consumers of exhaustive platform lists should add these keys.
- New issue codes include `defaults.invalid` and `card.part.unknown`. Incorrect defaults are reported even on pages with overrides.
- Packaging now builds the exported files before creating a tarball. The built package requires Node 22.12 or newer on Node.js.
