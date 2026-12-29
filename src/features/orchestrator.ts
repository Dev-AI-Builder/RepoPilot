import type {
  AnalysisProgressStep,
  AnalysisReport,
  AnalysisStageId,
  CheckResult,
} from '../types/analysis';
import type { GitHubTreeEntry, RateLimitInfo } from '../types/github';
import {
  fetchRepositoryFileText,
  fetchRepositoryMetadata,
  fetchRepositoryReadme,
  fetchRepositoryTree,
} from '../services/github/client';
import { GitHubApiError } from '../services/github/errors';
import { parseGitHubRepoInput } from '../utils/url';
import { analyzeRepositoryMetadata } from './repository/analyzeRepository';
import {
  analyzeStructureAndContribution,
  buildStructureSummary,
} from './structure/analyzeStructure';
import { analyzeLicense } from './license/analyzeLicense';
import { analyzeReadme } from './readme/analyzeReadme';
import { analyzeDocumentationLinks } from './links/analyzeLinks';
import { calculateScores } from './scoring/scoreEngine';
import { buildRecommendations } from './recommendations/buildRecommendations';

export const INITIAL_PROGRESS_STEPS: AnalysisProgressStep[] = [
  { id: 'validate', label: 'Validate GitHub URL', status: 'pending' },
  { id: 'metadata', label: 'Fetch repository metadata', status: 'pending' },
  { id: 'tree', label: 'Fetch repository file tree', status: 'pending' },
  { id: 'readme', label: 'Fetch & parse README', status: 'pending' },
  { id: 'license', label: 'Inspect license details', status: 'pending' },
  { id: 'analyzers', label: 'Run independent health checks', status: 'pending' },
  { id: 'links', label: 'Check documentation links', status: 'pending' },
  { id: 'score', label: 'Calculate score & recommendations', status: 'pending' },
];

export interface RunAnalysisOptions {
  input: string;
  fetchImpl?: typeof fetch;
  signal?: AbortSignal;
  skipCache?: boolean;
  checkExternalLinks?: boolean;
  onProgress?: (steps: AnalysisProgressStep[]) => void;
}

export async function runRepositoryAnalysis(options: RunAnalysisOptions): Promise<AnalysisReport> {
  const steps: AnalysisProgressStep[] = INITIAL_PROGRESS_STEPS.map((s) => ({ ...s }));
  const warnings: string[] = [];
  let apiCallsUsed = 0;
  let latestRateLimit: RateLimitInfo | null = null;

  const updateStep = (
    id: AnalysisStageId,
    status: AnalysisProgressStep['status'],
    detail?: string,
  ) => {
    const target = steps.find((s) => s.id === id);
    if (target) {
      target.status = status;
      target.detail = detail;
    }
    options.onProgress?.(steps.map((s) => ({ ...s })));
  };

  // 1. Validate URL
  updateStep('validate', 'running');
  const parsed = parseGitHubRepoInput(options.input);
  if (!parsed) {
    updateStep('validate', 'error', 'Unsupported or invalid GitHub repository URL.');
    throw new GitHubApiError({
      kind: 'INVALID_URL',
      message: 'Enter a valid public GitHub repository URL (e.g. https://github.com/owner/repo).',
    });
  }
  updateStep('validate', 'done', parsed.fullName);

  const clientOpts = {
    fetchImpl: options.fetchImpl,
    signal: options.signal,
    skipCache: options.skipCache,
  };

  // 2. Fetch repository metadata (fatal if repo doesn't exist / rate limited)
  updateStep('metadata', 'running');
  const repoResult = await fetchRepositoryMetadata(parsed.owner, parsed.repo, clientOpts);
  if (!repoResult.fromCache) apiCallsUsed += 1;
  if (repoResult.rateLimit) latestRateLimit = repoResult.rateLimit;
  const repo = repoResult.data;
  updateStep(
    'metadata',
    'done',
    repoResult.fromCache ? 'Loaded from session cache' : `Default branch: ${repo.default_branch}`,
  );

  // 3. Fetch file tree (isolated: empty repo / error does not crash metadata report)
  updateStep('tree', 'running');
  let treeEntries: GitHubTreeEntry[] = [];
  let treeTruncated = false;
  let treeAvailable = true;

  try {
    const treeResult = await fetchRepositoryTree(
      repo.owner.login,
      repo.name,
      repo.default_branch,
      clientOpts,
    );
    if (!treeResult.fromCache) apiCallsUsed += 1;
    if (treeResult.rateLimit) latestRateLimit = treeResult.rateLimit;
    treeEntries = treeResult.data.tree;
    treeTruncated = treeResult.data.truncated;
    if (treeTruncated) {
      warnings.push(
        'GitHub truncated the recursive file tree because this repository is very large. Some deeper file or internal link checks may be inconclusive.',
      );
      updateStep('tree', 'warning', `${treeEntries.length} entries (truncated)`);
    } else {
      updateStep('tree', 'done', `${treeEntries.length} entries`);
    }
  } catch (error) {
    if (error instanceof GitHubApiError && error.kind === 'ABORTED') throw error;
    treeAvailable = false;
    const msg = error instanceof Error ? error.message : 'Unable to fetch repository file tree.';
    warnings.push(`File tree unavailable: ${msg}`);
    updateStep('tree', 'warning', msg);
  }

  // 4. Fetch README (isolated)
  updateStep('readme', 'running');
  let readmeExists = false;
  let readmePath: string | null = null;
  let readmeContent = '';
  let readmeByteSize = 0;

  try {
    const readmeResult = await fetchRepositoryReadme(repo.owner.login, repo.name, clientOpts);
    if (!readmeResult.fromCache) apiCallsUsed += 1;
    if (readmeResult.rateLimit) latestRateLimit = readmeResult.rateLimit;
    readmeExists = readmeResult.exists;
    readmePath = readmeResult.path;
    readmeContent = readmeResult.content;
    readmeByteSize = readmeResult.byteSize;
    updateStep(
      'readme',
      readmeExists ? 'done' : 'warning',
      readmeExists ? `${readmePath ?? 'README.md'} fetched` : 'No README found',
    );
  } catch (error) {
    if (error instanceof GitHubApiError && error.kind === 'ABORTED') throw error;
    const msg = error instanceof Error ? error.message : 'Could not fetch README.';
    warnings.push(`README fetch failed: ${msg}`);
    updateStep('readme', 'warning', msg);
  }

  // 5. Build structure summary & conditionally inspect license file if SPDX is missing/NOASSERTION
  const structure = buildStructureSummary(treeEntries, treeTruncated, repo.language);
  const licenseFilePath = structure.detectedFiles.license ?? null;
  const needsLicenseInspection =
    Boolean(licenseFilePath) && (!repo.license?.spdx_id || repo.license.spdx_id === 'NOASSERTION');

  updateStep('license', 'running');
  let licenseFileText: string | null = null;
  if (needsLicenseInspection && licenseFilePath) {
    try {
      const fileResult = await fetchRepositoryFileText(
        repo.owner.login,
        repo.name,
        licenseFilePath,
        clientOpts,
      );
      if (!fileResult.fromCache) apiCallsUsed += 1;
      if (fileResult.rateLimit) latestRateLimit = fileResult.rateLimit;
      licenseFileText = fileResult.data;
      updateStep('license', 'done', `Inspected ${licenseFilePath}`);
    } catch (error) {
      if (error instanceof GitHubApiError && error.kind === 'ABORTED') throw error;
      warnings.push('Could not fetch license file text for heuristic verification.');
      updateStep('license', 'warning', 'Fallback heuristic unavailable');
    }
  } else {
    updateStep(
      'license',
      'done',
      repo.license?.spdx_id && repo.license.spdx_id !== 'NOASSERTION'
        ? `GitHub SPDX: ${repo.license.spdx_id}`
        : licenseFilePath
          ? licenseFilePath
          : 'No license file detected',
    );
  }

  // 6. Run independent analyzers with fault isolation
  updateStep('analyzers', 'running');
  const checks: CheckResult[] = [];

  const readmeAnalysis = analyzeReadme(readmeExists, readmePath, readmeContent, readmeByteSize);
  const [metaOutcome, structOutcome, licenseOutcome] = await Promise.allSettled([
    Promise.resolve(analyzeRepositoryMetadata(repo)),
    Promise.resolve(
      treeAvailable
        ? analyzeStructureAndContribution(structure, repo, readmeAnalysis.hasContributingSection)
        : [],
    ),
    Promise.resolve(analyzeLicense(repo, licenseFilePath, licenseFileText)),
  ]);

  checks.push(...readmeAnalysis.checks);

  if (metaOutcome.status === 'fulfilled') {
    checks.push(...metaOutcome.value);
  } else {
    warnings.push('Metadata analysis encountered an unexpected error.');
  }

  if (structOutcome.status === 'fulfilled' && treeAvailable) {
    checks.push(...structOutcome.value);
  } else if (!treeAvailable) {
    warnings.push(
      'Structure and contribution file checks were skipped because the file tree was unavailable.',
    );
  }

  const licenseSummary =
    licenseOutcome.status === 'fulfilled'
      ? licenseOutcome.value.summary
      : {
          status: 'unavailable' as const,
          spdxId: null,
          name: null,
          filePath: licenseFilePath,
          source: 'none' as const,
          note: 'License analysis failed unexpectedly.',
        };

  if (licenseOutcome.status === 'fulfilled') {
    checks.push(...licenseOutcome.value.checks);
  }

  updateStep('analyzers', 'done', `${checks.length} checks completed`);

  // 7. Documentation link checker (isolated)
  updateStep('links', 'running');
  let linkSummary = {
    total: 0,
    checkedExternal: 0,
    skippedExternal: 0,
    passed: 0,
    failed: 0,
    inconclusive: 0,
    malformed: 0,
    links: [] as AnalysisReport['links']['links'],
  };

  try {
    const linkResult = await analyzeDocumentationLinks({
      ast: readmeAnalysis.ast,
      sourceFile: readmePath ?? 'README.md',
      headings: readmeAnalysis.summary.headings,
      treeEntries,
      treeTruncated: treeTruncated || !treeAvailable,
      fetchImpl: options.fetchImpl,
      signal: options.signal,
      checkExternal: options.checkExternalLinks ?? true,
    });
    linkSummary = linkResult.summary;
    checks.push(...linkResult.checks);
    updateStep(
      'links',
      linkSummary.failed > 0 ? 'warning' : 'done',
      `${linkSummary.total} links (${linkSummary.inconclusive} inconclusive)`,
    );
  } catch (error) {
    if (error instanceof GitHubApiError && error.kind === 'ABORTED') throw error;
    warnings.push('Documentation link checker failed; link checks marked inconclusive.');
    updateStep('links', 'warning', 'Link check encountered an error');
  }

  // 8. Calculate transparent normalized scores & recommendations
  updateStep('score', 'running');
  const { categories, overall } = calculateScores(checks);
  const recommendations = buildRecommendations(checks);
  updateStep('score', 'done', `Score: ${overall.score}/100 (${overall.grade})`);

  return {
    id: `${repo.full_name.toLowerCase()}-${Date.now()}`,
    owner: repo.owner.login,
    repo: repo.name,
    repoUrl: repo.html_url,
    analyzedAt: new Date().toISOString(),
    metadata: repo,
    structure,
    readme: readmeAnalysis.summary,
    license: licenseSummary,
    links: linkSummary,
    checks,
    categories,
    overall,
    recommendations,
    warnings,
    rateLimit: latestRateLimit,
    apiCallsUsed,
  };
}
