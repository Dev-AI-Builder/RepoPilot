import { describe, expect, it } from 'vitest';
import { CATEGORY_DEFINITIONS, calculateScores } from '../../src/features/scoring/scoreEngine';
import {
  exportReportJson,
  exportReportMarkdown,
  exportReportPrintableHtml,
} from '../../src/features/export/exporters';
import { EXAMPLE_REPORT } from '../../src/features/example/exampleReport';
import type { CheckResult } from '../../src/types/analysis';

describe('scoreEngine', () => {
  it('category weights sum to exactly 100 points', () => {
    const sum = CATEGORY_DEFINITIONS.reduce((acc, c) => acc + c.weight, 0);
    expect(sum).toBe(100);
  });

  it('normalizes scores excluding N/A and inconclusive checks', () => {
    const checks: CheckResult[] = [
      {
        id: 'c1',
        category: 'documentation',
        title: 'Docs',
        status: 'pass',
        maxPoints: 10,
        earnedPoints: 10,
        summary: 'ok',
        reason: 'ok',
      },
      {
        id: 'c2',
        category: 'links',
        title: 'External',
        status: 'inconclusive',
        maxPoints: 3,
        earnedPoints: 0,
        summary: 'cors',
        reason: 'cors',
      },
      {
        id: 'c3',
        category: 'structure',
        title: 'Changelog',
        status: 'not_applicable',
        maxPoints: 4,
        earnedPoints: 0,
        summary: 'na',
        reason: 'na',
      },
    ];
    const result = calculateScores(checks);
    expect(result.overall.applicableMax).toBe(10);
    expect(result.overall.earnedPoints).toBe(10);
    expect(result.overall.score).toBe(100);
    expect(result.overall.grade).toBe('A');
    expect(result.categories.find((c) => c.id === 'links')?.normalizedScore).toBeNull();
  });
});

describe('exporters', () => {
  it('exports valid Markdown and JSON reports', () => {
    const md = exportReportMarkdown(EXAMPLE_REPORT);
    expect(md).toContain('# RepoPilot Health Report');
    expect(md).toContain(EXAMPLE_REPORT.metadata.full_name);

    const json = JSON.parse(exportReportJson(EXAMPLE_REPORT));
    expect(json.generator).toBe('RepoPilot');
    expect(json.repository.fullName).toBe(EXAMPLE_REPORT.metadata.full_name);
    expect(json.engineeringSignals.ciWorkflow).toBe('.github/workflows/ci.yml');
    expect(typeof json.overall.score).toBe('number');
  });

  it('escapes untrusted HTML inside printable HTML exports', () => {
    const malicious = {
      ...EXAMPLE_REPORT,
      metadata: {
        ...EXAMPLE_REPORT.metadata,
        full_name: 'evil/<script>alert(1)</script>',
      },
    };
    const html = exportReportPrintableHtml(malicious);
    expect(html).not.toContain('<script>alert(1)</script>');
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
  });
});
