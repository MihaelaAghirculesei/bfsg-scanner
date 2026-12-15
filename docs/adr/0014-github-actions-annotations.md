# 14. GitHub Actions annotations

Date: 2026-12-15

## Status

Accepted

## Context

In CI the scanner's verdict reaches a pull request only as a red or green
step. To see what failed, a reviewer opens the job log or downloads the
report artifact. GitHub Actions can show a step's findings on the run's
summary page and in the pull request's checks, as annotations: lines on
stdout in the form `::error title=…::message`. The README listed them
under "Not in scope (yet)".

Two limits shape the design:

- An annotation without a `file` is not placed in the diff. A finding
  belongs to a URL, not to a line of source, so the scanner has no file
  to give.
- GitHub keeps at most 10 error and 10 warning annotations per step and
  drops the rest without notice.

## Decision

**On when `GITHUB_ACTIONS` is `true`, with no flag.** The runner sets the
variable, and outside Actions the lines would be noise. Vitest's and
ESLint's GitHub reporters work the same way. The scan, the reports, and
the exit code do not change: annotations are extra output only.

**One annotation per violated rule, not per page.** A site-wide problem,
such as a missing `lang` on every page, is one entry that names up to
three example pages and counts the rest. The 10-per-level cap is then
spent on distinct problems. The report keeps the full per-page detail.

**The level follows `failOn`.** A rule at or above the threshold is an
`error`, the level of what fails the run. Below it, or with no impact
rating, it is a `warning`. Incomplete results are left out: they are
unconfirmed, not breaches, as in the report summary.

**A page that could not be scanned is an `error`,** listed before the
rules, because it is what makes the run exit 3. So is a run that discovers
no pages at all, the other exit-3 case.

**Most severe first, and a truncated list says so.** Past 10 of a level,
the tenth slot reads "N more error(s)", so a reader never takes a cut
list for the whole one.

**Message content:** the rule's help text, the WCAG success criteria and
EN 301 549 clauses, the example pages, and the rule's help URL. The
runner's escaping rules apply (`%`, CR and LF; plus `:` and `,` in the
title).

## Consequences

- `run()` takes an optional `env`, so tests set `GITHUB_ACTIONS` without
  touching `process.env` and the host CI does not change their output.
- Not added: an opt-out flag, `$GITHUB_STEP_SUMMARY` Markdown, or other
  CI systems' formats. They are separate decisions, to make when asked
  for.
