# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project
follows [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.5.0] - 2026-12-17

### Added

- GitHub Actions annotations: when `GITHUB_ACTIONS` is `true`, each violated
  rule is printed as an annotation (error at or above `--fail-on`, warning
  below), with its WCAG and EN 301 549 clauses and example pages. A page that
  could not be scanned, or a run that found no pages, is an error too. Shown
  on the run summary and in the pull request's checks. Exit codes and reports
  are unchanged. See ADR 0014.

### Changed

- Dependency bump: `playwright` 1.65.1 → 1.66.0. Dev: `@biomejs/biome` 2.6.9 →
  2.6.10, `@types/node` 24.19.4 → 24.19.5.

## [0.4.4] - 2026-12-04

### Security

- Development only: `minimatch` 11.0.5 → 11.0.10 and `glob` 14.0.4 → 14.0.7
  clear one high and three medium advisories
  ([GHSA-cf2h-pxjq-68xw](https://github.com/advisories/GHSA-cf2h-pxjq-68xw),
  [GHSA-hqmv-qgp3-jx75](https://github.com/advisories/GHSA-hqmv-qgp3-jx75),
  [GHSA-c859-jr93-m5j4](https://github.com/advisories/GHSA-c859-jr93-m5j4),
  [GHSA-qxr8-q827-836c](https://github.com/advisories/GHSA-qxr8-q827-836c)).
  Neither package ships with the published package.

### Fixed

- `@axe-core/playwright` 4.14.0 → 4.14.1: scans no longer hang on frames that
  cannot run scripts (for example sandboxed iframes); such frames are skipped.
  Dev: `@biomejs/biome` 2.6.8 → 2.6.9, `@types/node` 24.19.2 → 24.19.4,
  `vitest` 5.1.1 → 5.1.2.

## [0.4.3] - 2026-11-24

### Changed

- `axe-core` 4.14.0 → 4.14.1. Most fixes remove false positives
  (`empty-table-header`, `link-in-text-block`, `target-size`,
  `aria-valid-attr-value`), so finding counts usually go down. Two changes can
  add findings: `meta-viewport-scale` now reports invalid `user-scalable` and
  `maximum-scale` values, and `color-contrast` / `target-size` results can move
  in either direction for `position: absolute` and `fixed` elements. If you
  gate CI on violations, re-run your scan before raising the version.
- Dependency bump: `playwright` 1.65.0 → 1.65.1, `fast-xml-parser` 5.12.0 →
  5.12.1. Dev: `@biomejs/biome` 2.6.5 → 2.6.8, `vitest` 5.1.0 → 5.1.1.
  No behavior change.

## [0.4.2] - 2026-11-13

### Security

- `fast-xml-parser` 5.11.2 → 5.12.0 fixes a low severity advisory: scanning
  unterminated stop-node tags could use quadratic CPU
  ([GHSA-474x-hrwr-fgx4](https://github.com/advisories/GHSA-474x-hrwr-fgx4)).
  0.4.1 pinned the vulnerable version, so every install received it.
- Development only: `minimatch` is overridden to `^11.0.1` to clear
  [GHSA-g3hv-75wg-m249](https://github.com/advisories/GHSA-g3hv-75wg-m249).
  Overrides do not reach installs of the published package.

### Changed

- Dependency bump: `playwright` 1.64.1 → 1.65.0. Dev: `@biomejs/biome`
  2.5.15 → 2.6.5, `rimraf` 6.1.3 → 6.1.4, `vitest` 5.0.5 → 5.1.0.
  No behavior change.

## [0.4.1] - 2026-10-24

### Security

- `zod` 4.6.5 → 4.6.7 fixes a high severity advisory: validating oversized
  constrained collections could exhaust memory
  ([GHSA-mrhx-c7xc-m3w5](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5)).
  0.4.0 pinned the vulnerable version, so every install received it.

### Changed

- Dependency bump: `playwright` 1.64.0 → 1.64.1, `vitest` 5.0.3 → 5.0.5.
  No behavior change.

## [0.4.0] - 2026-10-19

### Fixed

- The default `wcagTags` left out `wcag21a`, the Level A criteria WCAG 2.1
  added, so a default run never checked SC 2.5.3 *Label in Name* (EN 301 549
  clause 9.2.5.3, rule `label-content-name-mismatch`, enabled since axe-core
  4.14). The default is now `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`. See
  ADR 0013. ([#65](https://github.com/MihaelaAghirculesei/bfsg-scanner/issues/65))

  **This can fail a CI gate that passed on 0.3.0:** a default run can now
  report SC 2.5.3 violations it did not report before. To keep the old rule
  set for now, list `wcag2a`, `wcag2aa`, `wcag21aa` in `wcagTags`.

## [0.3.0] - 2026-10-17

### Added

- `sitemapOrigin` config key / `--sitemap-origin <origin>` flag — the origin
  a sitemap was built for, when it is not `baseUrl`'s. Its entries and
  sub-sitemaps are rewritten onto `baseUrl`'s origin, so a local or staging
  build can be scanned against a sitemap that lists production URLs. See
  ADR 0012.

### Fixed

- Sitemap entries on another origin than `baseUrl` were dropped silently,
  so a local or staging build whose sitemap lists production URLs scanned
  only the home page and could exit `0`. They now produce a warning with
  the number skipped, and a sitemap that leaves no page on `baseUrl`'s
  origin falls back to the crawl; if that finds nothing either, the run
  exits `3`. ([#58](https://github.com/MihaelaAghirculesei/bfsg-scanner/issues/58))

### Changed

- The scan engine moves to `axe-core` 4.14.0 (with `@axe-core/playwright`
  4.14.0) and `playwright` 1.64.0. axe-core 4.14 fixes false positives and
  sharpens several rules, so the same site can report a slightly different
  set of findings than under 0.2.x.
- Dependency bump: `fast-xml-parser` 5.11.1 → 5.11.2, `@biomejs/biome`
  2.5.14 → 2.5.15, `@types/node` 24.19.0 → 24.19.2, `vitest` 5.0.2 → 5.0.3.
  No behavior change.

## [0.2.2] - 2026-09-29

### Fixed

- A sub-sitemap that answers `200` with something other than a sitemap (a
  soft-404 HTML page, a truncated file) is now skipped like an unreachable
  one. Previously it discarded the whole sitemap and fell back to crawling.
- A root sitemap that is not well-formed XML now falls back to crawling
  instead of aborting the run.
- An unexpected failure (Chromium not installed, an unwritable output
  directory) now prints a one-line message and exits `4`. Previously it
  crashed with a stack trace and exit code `1`, the code reserved for
  "violations found". See ADR 0011.

### Changed

- Dependency bump: `yaml` 2.9.0 → 2.9.1, `zod` 4.6.2 → 4.6.5. No behavior
  change.

## [0.2.1] - 2026-09-14

### Changed

- Dependency bump: `zod` 4.5.4 → 4.6.2, `@biomejs/biome` 2.5.12 → 2.5.13,
  `@types/node` 24.13.3 → 24.13.4. No behavior change.

## [0.2.0] - 2026-09-09

### Added

- `settleMs` config key / `--settle <ms>` flag — a pause between `load` and
  the scan, so a client-rendered page (a single-page app, or one that
  fetches its translations after load) is scanned hydrated rather than as
  its initial shell. Defaults to `0`; a server-rendered page is unaffected.
  See ADR 0010.

### Changed

- Minimum supported Node is now 22 (was 24). See ADR 0009.
- `schema/report.v1.json`: the `node.target` items are expressed as a
  `oneOf` (a string, or an array of strings) rather than a type union, so
  the schema passes ajv strict mode. The same reports validate and
  `schemaVersion` stays 1.

## [0.1.0] - 2026-09-01

First release.

### Added

- Site discovery: `sitemap.xml` first, then a `robots.txt`-respecting
  breadth-first crawl, bounded by `maxPages` and `excludePaths`.
- Scan engine: axe-core in Chromium via Playwright, with a concurrency pool,
  a per-host rate limit, retries, and an identifiable User-Agent.
- `report.json` — versioned, self-describing (`schemaVersion: 1`), with a
  shipped JSON Schema at `schema/report.v1.json`.
- Clause mapping: every finding is tagged with its WCAG success criteria and
  EN 301 549 clauses, read from axe-core rule metadata; the report rolls up
  the distinct breached clauses.
- `failOn` severity threshold driving the process exit code (`0`/`1`), plus
  `2` for bad configuration and `3` for an incomplete scan.
- Localised `report.html` (German or English) — a self-contained page — and
  `report.pdf` (the HTML printed to A4).
- CLI: a positional `url` argument for a one-page scan without a config
  file, `--config`, `--fail-on`, `--report-language`, `--output-dir`,
  `--format`, `--help`, `--version`.
- `reportFormats` config key / `--format` flag to choose which report files
  are written.
- Distributable package: a `bfsg-scanner` bin and a `dist` build that
  excludes tests.

[Unreleased]: https://github.com/MihaelaAghirculesei/bfsg-scanner/compare/v0.5.0...HEAD
[0.5.0]: https://github.com/MihaelaAghirculesei/bfsg-scanner/compare/v0.4.4...v0.5.0
[0.4.4]: https://github.com/MihaelaAghirculesei/bfsg-scanner/compare/v0.4.3...v0.4.4
[0.4.3]: https://github.com/MihaelaAghirculesei/bfsg-scanner/compare/v0.4.2...v0.4.3
[0.4.2]: https://github.com/MihaelaAghirculesei/bfsg-scanner/compare/v0.4.1...v0.4.2
[0.4.1]: https://github.com/MihaelaAghirculesei/bfsg-scanner/compare/v0.4.0...v0.4.1
[0.4.0]: https://github.com/MihaelaAghirculesei/bfsg-scanner/compare/v0.3.0...v0.4.0
[0.3.0]: https://github.com/MihaelaAghirculesei/bfsg-scanner/compare/v0.2.2...v0.3.0
[0.2.2]: https://github.com/MihaelaAghirculesei/bfsg-scanner/compare/v0.2.1...v0.2.2
[0.2.1]: https://github.com/MihaelaAghirculesei/bfsg-scanner/compare/v0.2.0...v0.2.1
[0.2.0]: https://github.com/MihaelaAghirculesei/bfsg-scanner/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/MihaelaAghirculesei/bfsg-scanner/releases/tag/v0.1.0
