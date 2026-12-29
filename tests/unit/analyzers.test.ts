import { describe, expect, it, vi } from 'vitest';
import { analyzeRepositoryMetadata } from '../../src/features/repository/analyzeRepository';
import {
  analyzeStructureAndContribution,
  buildStructureSummary,
} from '../../src/features/structure/analyzeStructure';
import { analyzeLicense } from '../../src/features/license/analyzeLicense';
import { analyzeReadme } from '../../src/features/readme/analyzeReadme';
import { analyzeDocumentationLinks } from '../../src/features/links/analyzeLinks';
import {
  HEALTHY_README,
  HEALTHY_REPO,
  HEALTHY_TREE,
  MALICIOUS_README,
  MINIMAL_PY_REPO,
  MINIMAL_PY_TREE,
} from '../fixtures/repositories';

describe('analyzeRepositoryMetadata', () => {
  it('passes healthy repo checks and marks archived maintenance N/A', () => {
    const now = new Date('2026-12-29T00:00:00.000Z').getTime();
    const healthy = analyzeRepositoryMetadata(HEALTHY_REPO, now);
    expect(healthy.every((c) => c.status === 'pass')).toBe(true);

    const archived = analyzeRepositoryMetadata({ ...HEALTHY_REPO, archived: true }, now);
    expect(archived.find((c) => c.id === 'meta-maintenance')?.status).toBe('not_applicable');
  });
});

describe('analyzeStructureAndContribution', () => {
  it('recognizes healthy TypeScript repo archetype and files', () => {
    const summary = buildStructureSummary(
      [
        ...HEALTHY_TREE,
        { path: '.github/workflows/ci.yml', mode: '100644', type: 'blob', sha: 'ci1' },
        { path: 'tests/app.test.ts', mode: '100644', type: 'blob', sha: 'ts1' },
        { path: '.github/dependabot.yml', mode: '100644', type: 'blob', sha: 'db1' },
      ],
      false,
      'TypeScript',
    );
    expect(summary.archetype).toBe('javascript');
    expect(summary.detectedFiles.ciWorkflow).toBe('.github/workflows/ci.yml');
    expect(summary.detectedFiles.testsDir).toBe('tests/app.test.ts');
    expect(summary.detectedFiles.dependencyBot).toBe('.github/dependabot.yml');
    const checks = analyzeStructureAndContribution(summary, HEALTHY_REPO, true);
    expect(checks.every((c) => c.status === 'pass')).toBe(true);
  });

  it('excludes standard community/meta files from root-clutter count', () => {
    const extraConfigs = Array.from({ length: 11 }, (_, i) => ({
      path: `config-${i}.json`,
      mode: '100644',
      type: 'blob' as const,
      sha: `cfg${i}`,
    }));
    const summary = buildStructureSummary([...HEALTHY_TREE, ...extraConfigs], false, 'TypeScript');
    expect(summary.topLevelEntries.length).toBeGreaterThan(18);
    const checks = analyzeStructureAndContribution(summary, HEALTHY_REPO, true);
    expect(checks.find((c) => c.id === 'struct-organization')?.status).toBe('pass');
  });

  it('marks optional enterprise files N/A for small student Python repos', () => {
    const summary = buildStructureSummary(MINIMAL_PY_TREE, false, 'Python');
    expect(summary.archetype).toBe('python');
    const checks = analyzeStructureAndContribution(summary, MINIMAL_PY_REPO, false);
    expect(checks.find((c) => c.id === 'struct-changelog')?.status).toBe('not_applicable');
    expect(checks.find((c) => c.id === 'struct-security')?.status).toBe('not_applicable');
    expect(checks.find((c) => c.id === 'contrib-coc')?.status).toBe('not_applicable');
  });
});

describe('analyzeLicense', () => {
  it('handles recognized SPDX, heuristic MIT, ambiguous custom, and missing license', () => {
    const recognized = analyzeLicense(HEALTHY_REPO, 'LICENSE', null);
    expect(recognized.summary.status).toBe('recognized');
    expect(recognized.summary.spdxId).toBe('MIT');

    const noAssertRepo = {
      ...HEALTHY_REPO,
      license: { key: 'other', name: 'Other', spdx_id: 'NOASSERTION', url: null },
    };
    const heuristic = analyzeLicense(
      noAssertRepo,
      'LICENSE',
      'MIT License\nPermission is hereby granted, free of charge, to any person...',
    );
    expect(heuristic.summary.status).toBe('recognized');
    expect(heuristic.summary.source).toBe('heuristic');

    const ambiguous = analyzeLicense(noAssertRepo, 'LICENSE', 'Custom proprietary terms only.');
    expect(ambiguous.summary.status).toBe('ambiguous');

    const missing = analyzeLicense(MINIMAL_PY_REPO, null, null);
    expect(missing.summary.status).toBe('missing');
  });
});

describe('analyzeReadme & analyzeDocumentationLinks', () => {
  it('detects missing README without throwing', () => {
    const res = analyzeReadme(false, null, '', 0);
    expect(res.summary.exists).toBe(false);
    expect(res.checks.find((c) => c.id === 'readme-exists')?.status).toBe('fail');
  });

  it('validates internal links and marks CORS failures inconclusive', async () => {
    const readme = analyzeReadme(true, 'README.md', HEALTHY_README, HEALTHY_README.length);
    const mockFetch = vi.fn().mockRejectedValue(new TypeError('CORS blocked'));
    const linkRes = await analyzeDocumentationLinks({
      ast: readme.ast,
      sourceFile: 'README.md',
      headings: readme.summary.headings,
      treeEntries: HEALTHY_TREE,
      treeTruncated: false,
      fetchImpl: mockFetch,
    });
    expect(linkRes.checks.find((c) => c.id === 'links-syntax')?.status).toBe('pass');
    expect(linkRes.checks.find((c) => c.id === 'links-internal')?.status).toBe('pass');
    expect(linkRes.summary.links.find((l) => l.raw === './docs/guide.md')?.status).toBe('pass');
    expect(linkRes.summary.links.find((l) => l.raw === '#installation')?.status).toBe('pass');
  });

  it('flags unsafe, empty, missing internal, and broken anchor links while keeping CORS inconclusive', async () => {
    const readme = analyzeReadme(true, 'README.md', MALICIOUS_README, MALICIOUS_README.length);
    const mockFetch = vi.fn().mockRejectedValue(new TypeError('Failed to fetch'));
    const linkRes = await analyzeDocumentationLinks({
      ast: readme.ast,
      sourceFile: 'README.md',
      headings: readme.summary.headings,
      treeEntries: HEALTHY_TREE,
      treeTruncated: false,
      fetchImpl: mockFetch,
    });

    expect(linkRes.summary.malformed).toBeGreaterThanOrEqual(2);
    expect(linkRes.checks.find((c) => c.id === 'links-syntax')?.status).toBe('fail');
    expect(linkRes.summary.links.find((l) => l.raw === './does-not-exist.md')?.status).toBe('fail');
    expect(linkRes.summary.links.find((l) => l.raw === '#no-such-heading')?.status).toBe('fail');
    expect(
      linkRes.summary.links.find((l) => l.raw === 'https://cors-blocked.example.com/doc')?.status,
    ).toBe('inconclusive');
  });
});
