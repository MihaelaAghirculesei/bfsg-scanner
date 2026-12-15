import { describe, expect, it } from 'vitest';
import type { PageScanResult, ScanFinding } from '../scan/index.js';
import {
  type Annotation,
  annotationsFor,
  formatAnnotation,
  MAX_ANNOTATIONS_PER_LEVEL,
} from './annotations.js';
import { buildReport } from './build.js';
import type { ImpactThreshold } from './verdict.js';

const TAGS: Readonly<Record<string, readonly string[]>> = {
  'color-contrast': ['cat.color', 'wcag2aa', 'wcag143', 'EN-301-549', 'EN-9.1.4.3'],
  'image-alt': ['cat.text-alternatives', 'wcag2a', 'wcag111', 'EN-301-549', 'EN-9.1.1.1'],
  'html-has-lang': ['cat.language', 'wcag2a', 'wcag311', 'EN-301-549', 'EN-9.3.1.1'],
  region: ['cat.keyboard', 'best-practice'],
};

function finding(ruleId: string, impact: ScanFinding['impact']): ScanFinding {
  return {
    ruleId,
    tags: TAGS[ruleId] ?? [],
    impact,
    description: `${ruleId} description`,
    help: `${ruleId} help`,
    helpUrl: `https://dequeuniversity.com/rules/axe/${ruleId}`,
    nodes: [{ target: ['#node'], html: '<span></span>', failureSummary: null }],
  };
}

function okPage(url: string, violations: ScanFinding[]): PageScanResult {
  return { status: 'ok', url, violations, incomplete: [] };
}

function annotate(pages: PageScanResult[], failOn: ImpactThreshold = 'serious'): Annotation[] {
  const report = buildReport(
    { pages },
    { baseUrl: 'https://example.de', wcagTags: ['wcag2aa'], failOn },
    { generatedAt: new Date('2026-01-02T03:04:05.000Z'), tool: { name: 'x', version: '1' } },
  );
  return annotationsFor(report);
}

describe('annotationsFor', () => {
  it('returns nothing for a clean scan', () => {
    expect(annotate([okPage('https://example.de/', [])])).toEqual([]);
  });

  it('groups a rule violated on several pages into one annotation', () => {
    const annotations = annotate([
      okPage('https://example.de/a', [finding('html-has-lang', 'serious')]),
      okPage('https://example.de/b', [finding('html-has-lang', 'serious')]),
    ]);

    expect(annotations).toEqual([
      {
        level: 'error',
        title: 'bfsg-scanner: html-has-lang (serious)',
        message: [
          'html-has-lang help',
          'WCAG 2.1 SC 3.1.1 · EN 301 549 9.3.1.1',
          '2 page(s): https://example.de/a, https://example.de/b',
          'https://dequeuniversity.com/rules/axe/html-has-lang',
        ].join('\n'),
      },
    ]);
  });

  it('lists three example pages and counts the rest', () => {
    const pages = ['a', 'b', 'c', 'd', 'e'].map((p) =>
      okPage(`https://example.de/${p}`, [finding('image-alt', 'critical')]),
    );

    const [annotation] = annotate(pages);

    expect(annotation?.message).toContain(
      '5 page(s): https://example.de/a, https://example.de/b, https://example.de/c and 2 more',
    );
  });

  it('makes a rule an error at or above failOn and a warning below it', () => {
    const annotations = annotate(
      [
        okPage('https://example.de/', [
          finding('color-contrast', 'serious'),
          finding('image-alt', 'critical'),
        ]),
      ],
      'critical',
    );

    expect(annotations.map((a) => [a.level, a.title])).toEqual([
      ['error', 'bfsg-scanner: image-alt (critical)'],
      ['warning', 'bfsg-scanner: color-contrast (serious)'],
    ]);
  });

  it('warns about a finding with no impact rating instead of failing on it', () => {
    const [annotation] = annotate([okPage('https://example.de/', [finding('region', null)])]);

    expect(annotation).toMatchObject({
      level: 'warning',
      title: 'bfsg-scanner: region (no impact rating)',
    });
    // No WCAG or EN 301 549 tag on the rule: no clause line.
    expect(annotation?.message.split('\n')).toEqual([
      'region help',
      '1 page(s): https://example.de/',
      'https://dequeuniversity.com/rules/axe/region',
    ]);
  });

  it('orders by severity, most severe first', () => {
    const annotations = annotate(
      [
        okPage('https://example.de/', [
          finding('region', null),
          finding('color-contrast', 'moderate'),
          finding('html-has-lang', 'serious'),
          finding('image-alt', 'critical'),
        ]),
      ],
      'minor',
    );

    expect(annotations.map((a) => a.title)).toEqual([
      'bfsg-scanner: image-alt (critical)',
      'bfsg-scanner: html-has-lang (serious)',
      'bfsg-scanner: color-contrast (moderate)',
      'bfsg-scanner: region (no impact rating)',
    ]);
  });

  it('reports a page that could not be scanned as an error, ahead of the rules', () => {
    const annotations = annotate([
      okPage('https://example.de/', [finding('image-alt', 'critical')]),
      { status: 'error', url: 'https://example.de/down', error: 'net::ERR_CONNECTION_REFUSED' },
    ]);

    expect(annotations[0]).toEqual({
      level: 'error',
      title: 'bfsg-scanner: page could not be scanned',
      message: 'https://example.de/down\nnet::ERR_CONNECTION_REFUSED',
    });
    expect(annotations[1]?.title).toBe('bfsg-scanner: image-alt (critical)');
  });

  it('leaves incomplete results out', () => {
    const annotations = annotate([
      {
        status: 'ok',
        url: 'https://example.de/',
        violations: [],
        incomplete: [finding('color-contrast', 'serious')],
      },
    ]);

    expect(annotations).toEqual([]);
  });

  it('caps each level and says how many were left out', () => {
    const pages = Array.from({ length: 12 }, (_, i) =>
      okPage(`https://example.de/${i}`, [finding(`rule-${String(i).padStart(2, '0')}`, 'serious')]),
    );

    const annotations = annotate(pages);

    expect(annotations).toHaveLength(MAX_ANNOTATIONS_PER_LEVEL);
    expect(annotations.at(-2)?.title).toBe('bfsg-scanner: rule-08 (serious)');
    expect(annotations.at(-1)).toEqual({
      level: 'error',
      title: 'bfsg-scanner: 3 more error(s)',
      message: 'GitHub shows 10 annotations per level; 3 more are listed in the report.',
    });
  });

  it('caps errors and warnings separately', () => {
    const errors = Array.from({ length: 10 }, (_, i) => finding(`error-${i}`, 'critical'));
    const warnings = Array.from({ length: 10 }, (_, i) => finding(`warning-${i}`, 'minor'));

    const annotations = annotate([okPage('https://example.de/', [...errors, ...warnings])]);

    expect(annotations.filter((a) => a.level === 'error')).toHaveLength(10);
    expect(annotations.filter((a) => a.level === 'warning')).toHaveLength(10);
  });
});

describe('formatAnnotation', () => {
  it('writes a workflow command', () => {
    expect(formatAnnotation({ level: 'warning', title: 'Title', message: 'Message' })).toBe(
      '::warning title=Title::Message',
    );
  });

  it('escapes the message and the title the way the runner expects', () => {
    const line = formatAnnotation({
      level: 'error',
      title: 'rule: a, b 100%',
      message: 'line 1\r\nline 2 at 50%: ok, done',
    });

    expect(line).toBe('::error title=rule%3A a%2C b 100%25::line 1%0D%0Aline 2 at 50%25: ok, done');
    // Stays one line: a raw newline would end the command early.
    expect(line).not.toMatch(/[\r\n]/);
  });
});
