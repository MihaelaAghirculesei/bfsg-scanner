import type { ImpactValue } from 'axe-core';
import type { Report, ReportFinding } from './types.js';
import { IMPACT_RANK, meetsThreshold } from './verdict.js';

/**
 * GitHub Actions annotations for a report (see ADR 0014).
 *
 * A finding belongs to a URL, not to a line of source, so the annotations
 * carry no `file`: GitHub shows them on the run's summary page and in the
 * pull request's checks, not inline in the diff.
 */
export type AnnotationLevel = 'error' | 'warning';

export interface Annotation {
  readonly level: AnnotationLevel;
  readonly title: string;
  readonly message: string;
}

/**
 * GitHub keeps at most 10 annotations of each level per step and drops the
 * rest without a word. Past the cap, the last slot says how many were left
 * out, so a truncated list never reads as the complete one.
 */
export const MAX_ANNOTATIONS_PER_LEVEL = 10;

/** Example URLs listed per rule; the full list is in the report. */
const MAX_URLS_PER_RULE = 3;

interface RuleGroup {
  readonly finding: ReportFinding;
  readonly urls: string[];
}

/**
 * One annotation per violated rule, across all pages, plus one per page that
 * could not be scanned.
 *
 * Grouping by rule keeps a site-wide problem (a missing `lang` on every
 * page) to a single entry, so the 10-per-level cap is spent on distinct
 * problems. A rule at or above `target.failOn` is an `error`, the level of
 * what fails the run; below it, or with no impact rating, a `warning`.
 * Incomplete results are left out: they are unconfirmed, not breaches.
 * Most severe first, so a truncated list keeps what matters.
 */
export function annotationsFor(report: Report): Annotation[] {
  const groups = new Map<string, RuleGroup>();
  const failures: Annotation[] = [];

  for (const page of report.pages) {
    if (page.status === 'error') {
      failures.push({
        level: 'error',
        title: 'bfsg-scanner: page could not be scanned',
        message: `${page.url}\n${page.error}`,
      });
      continue;
    }
    for (const finding of page.violations) {
      const group = groups.get(finding.ruleId);
      if (group === undefined) {
        groups.set(finding.ruleId, { finding, urls: [page.url] });
      } else {
        group.urls.push(page.url);
      }
    }
  }

  const rules = [...groups.values()]
    .sort(
      (a, b) =>
        severity(b.finding.impact) - severity(a.finding.impact) ||
        a.finding.ruleId.localeCompare(b.finding.ruleId),
    )
    .map((group) => ruleAnnotation(group, report));

  const all = [...failures, ...rules];
  return [...capped(all, 'error'), ...capped(all, 'warning')];
}

function ruleAnnotation({ finding, urls }: RuleGroup, report: Report): Annotation {
  const level = meetsThreshold(finding.impact, report.target.failOn) ? 'error' : 'warning';
  const lines = [finding.help];

  const { wcagSc, en301549 } = finding.clauses;
  const clauses = [
    ...(wcagSc.length > 0 ? [`WCAG 2.1 SC ${wcagSc.join(', ')}`] : []),
    ...(en301549.length > 0 ? [`EN 301 549 ${en301549.join(', ')}`] : []),
  ];
  if (clauses.length > 0) {
    lines.push(clauses.join(' · '));
  }

  const shown = urls.slice(0, MAX_URLS_PER_RULE);
  const more = urls.length - shown.length;
  lines.push(
    `${urls.length} page(s): ${shown.join(', ')}${more > 0 ? ` and ${more} more` : ''}`,
    finding.helpUrl,
  );

  return {
    level,
    title: `bfsg-scanner: ${finding.ruleId} (${finding.impact ?? 'no impact rating'})`,
    message: lines.join('\n'),
  };
}

/** Rank for sorting: `critical` highest, an unrated impact below `minor`. */
function severity(impact: ImpactValue): number {
  return IMPACT_RANK.indexOf(impact as (typeof IMPACT_RANK)[number]);
}

function capped(annotations: readonly Annotation[], level: AnnotationLevel): Annotation[] {
  const ofLevel = annotations.filter((annotation) => annotation.level === level);
  if (ofLevel.length <= MAX_ANNOTATIONS_PER_LEVEL) {
    return ofLevel;
  }
  const kept = ofLevel.slice(0, MAX_ANNOTATIONS_PER_LEVEL - 1);
  const omitted = ofLevel.length - kept.length;
  return [
    ...kept,
    {
      level,
      title: `bfsg-scanner: ${omitted} more ${level}(s)`,
      message: `GitHub shows ${MAX_ANNOTATIONS_PER_LEVEL} annotations per level; ${omitted} more are listed in the report.`,
    },
  ];
}

/**
 * The annotation as a GitHub Actions workflow command, one line, for stdout.
 * Escaping follows the runner's rules: `%`, CR and LF in the message; those
 * plus `:` and `,` in a property value.
 */
export function formatAnnotation({ level, title, message }: Annotation): string {
  return `::${level} title=${escapeProperty(title)}::${escapeData(message)}`;
}

function escapeData(value: string): string {
  return value.replaceAll('%', '%25').replaceAll('\r', '%0D').replaceAll('\n', '%0A');
}

function escapeProperty(value: string): string {
  return escapeData(value).replaceAll(':', '%3A').replaceAll(',', '%2C');
}
