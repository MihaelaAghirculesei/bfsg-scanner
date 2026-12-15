# bfsg-scanner

[![npm](https://img.shields.io/npm/v/bfsg-scanner?logo=npm)](https://www.npmjs.com/package/bfsg-scanner)
[![CI](https://github.com/MihaelaAghirculesei/bfsg-scanner/actions/workflows/ci.yml/badge.svg)](https://github.com/MihaelaAghirculesei/bfsg-scanner/actions/workflows/ci.yml)
[![npm provenance](https://img.shields.io/badge/npm-provenance-blue?logo=npm)](https://www.npmjs.com/package/bfsg-scanner#provenance)
[![node](https://img.shields.io/node/v/bfsg-scanner)](https://nodejs.org)
[![license](https://img.shields.io/npm/l/bfsg-scanner)](./LICENSE)

**Since 28 June 2025, Germany's [BFSG](https://www.gesetze-im-internet.de/bfsg/)
has made digital accessibility a legal requirement for many consumer-facing
businesses — online shops, banking, booking, ticketing and more.**
`bfsg-scanner` scans a whole site for
[WCAG 2.1 AA](https://www.w3.org/TR/WCAG21/) breaches and turns them into a
citeable conformance report you can file as a record or use to gate a release.

Built on [Playwright](https://playwright.dev) and
[axe-core](https://github.com/dequelabs/axe-core). Every finding is mapped
through [EN 301 549](https://www.etsi.org/deliver/etsi_en/301500_301599/301549/)
to the BFSG clause it breaches — not left as a bare rule ID.

Requires **Node.js ≥ 22**.

> **How I use it:** a one-command accessibility audit of a client site before
> launch. Pointed at the W3C's
> [deliberately inaccessible demo](https://www.w3.org/WAI/demos/bad/), a run
> flags **24 issues across 5 pages** — 11 critical, 13 serious — each tagged
> with its WCAG success criterion and EN 301 549 clause, in one PDF for the file.

> **Field-tested:** a 9-page run against a real production site
> ([aghirculesei.de](https://aghirculesei.de)) surfaced five WCAG
> 2.1 AA breaches the manual review had missed — an unlabelled form control, a
> malformed `tablist`, a keyboard-trapped scroll region, sub-4.5:1 toggle
> labels, colour-only links — each mapped to its EN 301 549 clause. All fixed;
> the site now scans clean.

[![Accessibility scan report](./examples/report-screenshot.png)](https://mihaelaaghirculesei.github.io/bfsg-scanner/)

<sub>A real run against the W3C WAI Before/After Demonstration ·
[open the rendered report](https://mihaelaaghirculesei.github.io/bfsg-scanner/) ·
[HTML](./examples/report.html) · [JSON](./examples/report.json) · [PDF](./examples/report.pdf)</sub>

**Case study:** [aghirculesei.de/case-study/bfsg-scanner](https://aghirculesei.de/case-study/bfsg-scanner/) —
the problem, the design decisions and the results, on my portfolio.

## What it does

1. **Discovers** the pages of a site — `sitemap.xml` first, then a
   `robots.txt`-respecting breadth-first crawl, bounded by `maxPages`.
2. **Scans** each page in a real Chromium via axe-core, with a concurrency
   pool and a per-host rate limit, sending an identifiable User-Agent.
3. **Reports** the result as `report.json`, `report.html` (German or English),
   and `report.pdf`, with each violation tagged with its WCAG success
   criteria and EN 301 549 clauses.
4. **Exits non-zero** when violations reach a configurable severity
   threshold, so a CI job can gate a merge on accessibility.

## Why not pa11y-ci or Lighthouse CI?

For a raw WCAG signal in CI, those tools are a fine choice and more mature.
`bfsg-scanner` exists for the case where the output has to stand as a
**compliance record under German law**, not just a passing check:

- **Every finding is resolved to an EN 301 549 clause**, the harmonised
  standard § 4 BFSG grants a presumption of conformity against — so the
  report cites the provision at issue, not a bare `axe` rule ID.
- **The artefact is the deliverable.** A single self-contained PDF, in German
  or English, that leads with a pass/fail verdict and the breached clauses —
  something you can attach to a file, a contract, or an audit response.
- **Site-wide in one command**, with sitemap + `robots.txt`-aware crawl,
  per-host rate limiting and an identifiable User-Agent — no per-URL list to
  maintain.

It does not replace a manual audit: automated checks catch a fraction of WCAG.
It makes the part a machine *can* check citeable and repeatable.

## Quick start

```sh
npx bfsg-scanner https://example.de

# scan one page, JSON only, fail the process on any "critical" finding:
npx bfsg-scanner https://example.de --format json --fail-on critical
```

The first run needs a Chromium build for Playwright:

```sh
npx playwright install chromium
```

Install it for repeated use with `npm i -g bfsg-scanner`.

## From source

```sh
git clone https://github.com/MihaelaAghirculesei/bfsg-scanner.git
cd bfsg-scanner
npm ci
npx playwright install chromium
npm run build
node dist/cli/index.js --help   # or `npm link` for the bfsg-scanner command
```

## Usage

```
bfsg-scanner [url] [options]
```

| Argument / option        | Meaning |
|--------------------------|---------|
| `url`                    | Base URL to scan. Omit it to load a config file instead. |
| `-c, --config <path>`    | YAML config file (default: `bfsg.config.yaml`). Not allowed together with a `url`. |
| `--fail-on <level>`      | `critical` \| `serious` \| `moderate` \| `minor` (default: `serious`). |
| `--report-language <l>`  | `de` \| `en` (default: `de`). |
| `--output-dir <dir>`     | Directory for the report files (default: `reports`). |
| `--format <list>`        | Comma-separated subset of `json,html,pdf` (default: all three). |
| `--settle <ms>`          | Pause after `load`, before the scan, for a client-rendered page to hydrate (default: `0`). |
| `--sitemap-origin <o>`   | Origin the sitemap was built for, rewritten onto the `url`'s origin — for a local or staging build whose sitemap lists production URLs (default: none). |
| `-h, --help`             | Show help and exit. |
| `-V, --version`          | Print the version and exit. |

A `url` argument scans that one page with defaults; anything more (a page
budget, excluded paths, a custom rule set) needs a config file.

## Configuration

A YAML file — `bfsg.config.yaml` by default, or `--config <path>`. Only
`baseUrl` is required; every other key falls back to the default shown.

```yaml
baseUrl: "https://example.de"     # required

# sitemapOrigin: "https://example.de"  # origin the sitemap was built for (see below)
maxPages: 50                      # sitemap + crawl combined
settleMs: 0                       # pause after load before the scan (see below)
wcagTags:                         # axe rule sets to run
  - wcag2a
  - wcag2aa
  - wcag21a
  - wcag21aa
excludePaths: []                  # URL-path globs to skip while crawling
outputDir: reports                # where the report files are written
failOn: serious                   # critical | serious | moderate | minor
reportLanguage: de                # de | en — language of the HTML/PDF report
reportFormats:                    # any non-empty subset of json | html | pdf
  - json
  - html
  - pdf
```

CLI flags override the matching config key. See the annotated
[`bfsg.config.yaml`](./bfsg.config.yaml) in this repo for a working example.

**`settleMs`** — the scan reads the DOM as soon as the page fires `load`.
For a server-rendered site that is the finished page and `0` is right. A
site that renders in the browser — a single-page app, or one that fetches
its translations after load — is still a shell at that point, and the scan
would flag controls that populate a moment later. Set `settleMs` to a bit
more than that site's slowest post-load render (`1000`–`3000` is typical);
it is added to every page's scan time.

**`sitemapOrigin`** — a sitemap lists absolute URLs, and only entries on
`baseUrl`'s origin are scanned. Scanning a local or staging build whose
sitemap still lists production URLs would otherwise drop every entry: the
scanner warns with the number skipped, and when none are left it crawls
from `baseUrl` instead (exit `3` if that finds nothing either). Set
`sitemapOrigin` (or `--sitemap-origin`) to the production origin and its
entries — and sub-sitemaps — are rewritten onto `baseUrl`'s origin, path
and query kept:

```sh
npx bfsg-scanner http://localhost:8080/ --sitemap-origin https://example.de
```

## Output

Written to `outputDir`, overwritten each run:

- **`report.json`** — the machine-readable result. Its shape is described by
  [`schema/report.v1.json`](./schema/report.v1.json) (JSON Schema, shipped
  with the package); `schemaVersion` is `1`.
- **`report.html`** — a self-contained page (no external assets) leading with
  the pass/fail verdict, the breached WCAG / EN 301 549 clauses, and the
  findings per page.
- **`report.pdf`** — the HTML report printed to A4, for filing as the
  compliance record.

The terminal prints a summary and the distinct breached clauses.

## Exit codes

| Code | Meaning |
|------|---------|
| `0`  | Scan completed; nothing at or above `--fail-on`. |
| `1`  | Scan completed; violations at or above `--fail-on`. |
| `2`  | Invalid arguments or configuration. |
| `3`  | No pages discovered, or a page could not be scanned. |
| `4`  | Unexpected error — e.g. Chromium not installed, output directory not writable. |

`3` outranks `1`: a run with unreachable pages scanned an incomplete site, so
"no violations found" would be a claim the data cannot support. `4` means
the run itself broke, not the site: fix the environment and run again.

## Use in CI

The non-zero exit at or above `--fail-on` lets a CI job block a merge on
accessibility. A GitHub Actions step:

```yaml
- uses: actions/setup-node@v7
  with:
    node-version: 22
- run: npx playwright install --with-deps chromium
- run: npx bfsg-scanner https://staging.example.de --fail-on serious
- if: always()
  uses: actions/upload-artifact@v7
  with:
    name: accessibility-report
    path: reports/
```

`--fail-on serious` fails the step on any `serious` or `critical` finding;
`if: always()` keeps the report even on a failing run.

In GitHub Actions the scanner also prints its findings as
[annotations](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-commands#setting-an-error-message):
one per violated rule, with its WCAG and EN 301 549 clauses and example
pages, on the run's summary page and in the pull request's checks. Rules at
or above `--fail-on` are errors, the rest warnings. Nothing to configure: it
turns on when `GITHUB_ACTIONS` is `true`. GitHub shows 10 annotations per
level, most severe first; the report has the full list.

## How the clause mapping works

axe-core's rule metadata already carries the mapping: a rule tagged
`wcag143` checks WCAG SC 1.4.3, `EN-9.1.4.3` maps it to that EN 301 549
clause. The scanner reads those tags rather than maintaining a hand-authored
table. § 4 BFSG presumes conformity for content that meets the relevant
harmonised standard — for the web, EN 301 549, whose Chapter 9 references
WCAG 2.1 level A/AA — so the EN 301 549 clauses in the report are the
corresponding citations. This is not legal advice.

## Responsible use

This tool sends real traffic to whatever site you point it at. Scan only
sites you own or are authorised to test. See
[`docs/SCANNING-ETHICS.md`](./docs/SCANNING-ETHICS.md).

## Not in scope (yet)

Deliberate omissions for now, not oversights:

- per-rule waivers / ignore lists
- a baseline and run-to-run diff
- scanning behind authentication
- multi-site batch runs

## Design decisions

Each significant choice is recorded as an ADR in [`docs/adr/`](./docs/adr).

## Security

To report a vulnerability in the tool, see [`SECURITY.md`](./SECURITY.md).

## License

[MIT](./LICENSE)
