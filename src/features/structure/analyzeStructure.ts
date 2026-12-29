import type { CheckResult, ProjectArchetype, StructureSummary } from '../../types/analysis';
import type { GitHubRepo, GitHubTreeEntry } from '../../types/github';

const ARCHETYPE_LABELS: Record<ProjectArchetype, string> = {
  javascript: 'JavaScript / TypeScript',
  python: 'Python',
  rust: 'Rust',
  go: 'Go',
  java: 'Java / JVM',
  dotnet: '.NET / C#',
  docs: 'Documentation / Content',
  'web-static': 'Static Web',
  generic: 'General Project',
};

function findFile(paths: string[], matcher: (lowerPath: string) => boolean): string | null {
  return paths.find((p) => matcher(p.toLowerCase())) ?? null;
}

export function detectProjectArchetype(
  entries: GitHubTreeEntry[],
  language: string | null,
): ProjectArchetype {
  const rootFiles = new Set(
    entries
      .filter((e) => e.type === 'blob' && !e.path.includes('/'))
      .map((e) => e.path.toLowerCase()),
  );

  if (rootFiles.has('package.json')) return 'javascript';
  if (rootFiles.has('cargo.toml')) return 'rust';
  if (rootFiles.has('go.mod')) return 'go';
  if (
    rootFiles.has('pyproject.toml') ||
    rootFiles.has('requirements.txt') ||
    rootFiles.has('setup.py')
  ) {
    return 'python';
  }
  if (
    rootFiles.has('pom.xml') ||
    rootFiles.has('build.gradle') ||
    rootFiles.has('build.gradle.kts')
  ) {
    return 'java';
  }
  if (Array.from(rootFiles).some((f) => f.endsWith('.sln') || f.endsWith('.csproj'))) {
    return 'dotnet';
  }

  const allFiles = entries.filter((e) => e.type === 'blob').map((e) => e.path.toLowerCase());
  const docFiles = allFiles.filter((f) => /\.(md|mdx|rst|txt|adoc)$/.test(f));
  if (allFiles.length > 0 && docFiles.length / allFiles.length >= 0.7 && !language) {
    return 'docs';
  }
  if (rootFiles.has('index.html')) return 'web-static';

  const lang = language?.toLowerCase() ?? '';
  if (lang === 'typescript' || lang === 'javascript') return 'javascript';
  if (lang === 'python') return 'python';
  if (lang === 'rust') return 'rust';
  if (lang === 'go') return 'go';
  if (lang === 'java' || lang === 'kotlin') return 'java';
  if (lang === 'c#') return 'dotnet';
  return 'generic';
}

export function buildStructureSummary(
  entries: GitHubTreeEntry[],
  truncated: boolean,
  language: string | null,
): StructureSummary {
  const blobPaths = entries.filter((e) => e.type === 'blob').map((e) => e.path);
  const treePaths = entries.filter((e) => e.type === 'tree').map((e) => e.path);

  const topLevelSet = new Set<string>();
  for (const entry of entries) {
    const first = entry.path.split('/')[0];
    if (first) topLevelSet.add(first);
  }
  const topLevelEntries = Array.from(topLevelSet).sort((a, b) => a.localeCompare(b));

  const archetype = detectProjectArchetype(entries, language);

  const detectedFiles: Record<string, string | null> = {
    readme: findFile(blobPaths, (p) => /^readme(\.[a-z0-9]+)?$/.test(p)),
    license: findFile(blobPaths, (p) => /^(license|licence|copying)(\.[a-z0-9]+)?$/.test(p)),
    contributing: findFile(blobPaths, (p) =>
      /^(contributing|docs\/contributing|\.github\/contributing)(\.[a-z0-9]+)?$/.test(p),
    ),
    codeOfConduct: findFile(blobPaths, (p) =>
      /^(code_of_conduct|docs\/code_of_conduct|\.github\/code_of_conduct)(\.[a-z0-9]+)?$/.test(p),
    ),
    security: findFile(blobPaths, (p) =>
      /^(security|docs\/security|\.github\/security)(\.[a-z0-9]+)?$/.test(p),
    ),
    changelog: findFile(blobPaths, (p) =>
      /^(changelog|changes|history|release_notes)(\.[a-z0-9]+)?$/.test(p),
    ),
    gitignore: findFile(blobPaths, (p) => p === '.gitignore'),
    issueTemplate: findFile(
      blobPaths,
      (p) =>
        p.startsWith('.github/issue_template/') ||
        p === '.github/issue_template.md' ||
        p === 'issue_template.md',
    ),
    prTemplate: findFile(
      blobPaths,
      (p) =>
        p === '.github/pull_request_template.md' ||
        p === 'pull_request_template.md' ||
        p.startsWith('.github/pull_request_template/'),
    ),
    ciWorkflow: findFile(
      blobPaths,
      (p) =>
        (p.startsWith('.github/workflows/') && (p.endsWith('.yml') || p.endsWith('.yaml'))) ||
        p === '.gitlab-ci.yml' ||
        p === '.circleci/config.yml',
    ),
    testsDir: findFile(
      blobPaths,
      (p) =>
        /^(tests?|__tests__|spec)\//.test(p) ||
        /\.(test|spec)\.[a-z0-9]+$/.test(p) ||
        /(^|\/)test_[^/]+\.py$/.test(p),
    ),
    dependencyBot: findFile(
      blobPaths,
      (p) =>
        p === '.github/dependabot.yml' ||
        p === '.github/dependabot.yaml' ||
        p === 'renovate.json' ||
        p === '.github/renovate.json',
    ),
    editorConfig: findFile(blobPaths, (p) => p === '.editorconfig'),
    funding: findFile(blobPaths, (p) => p === '.github/funding.yml'),
  };

  return {
    archetype,
    archetypeLabel: ARCHETYPE_LABELS[archetype],
    totalFiles: blobPaths.length,
    totalDirectories: treePaths.length,
    topLevelEntries,
    truncated,
    detectedFiles,
  };
}

export function analyzeStructureAndContribution(
  summary: StructureSummary,
  repo: GitHubRepo,
  hasReadmeContributingSection: boolean,
): CheckResult[] {
  const checks: CheckResult[] = [];
  const isSmallProject = summary.totalFiles <= 12 && repo.stargazers_count < 25;
  const isDocsOnly = summary.archetype === 'docs';
  const f = summary.detectedFiles;

  // --- PROJECT STRUCTURE (20 pts) ---

  // 1. .gitignore (6 pts)
  if (isDocsOnly) {
    checks.push({
      id: 'struct-gitignore',
      category: 'structure',
      title: '.gitignore configuration',
      status: f.gitignore ? 'pass' : 'not_applicable',
      maxPoints: 6,
      earnedPoints: f.gitignore ? 6 : 0,
      summary: f.gitignore
        ? 'Found .gitignore file.'
        : 'Not mandatory for a documentation-only repository.',
      reason: 'Pure documentation repos often do not produce build artifacts to ignore.',
      evidence: f.gitignore ?? undefined,
    });
  } else if (f.gitignore) {
    checks.push({
      id: 'struct-gitignore',
      category: 'structure',
      title: '.gitignore configuration',
      status: 'pass',
      maxPoints: 6,
      earnedPoints: 6,
      summary: '.gitignore is present at the repository root.',
      reason: 'Helps prevent committing build artifacts, caches, and secret files.',
      evidence: f.gitignore,
    });
  } else {
    checks.push({
      id: 'struct-gitignore',
      category: 'structure',
      title: '.gitignore configuration',
      status: 'fail',
      maxPoints: 6,
      earnedPoints: 0,
      summary: 'Missing .gitignore file.',
      reason:
        'Without .gitignore, local caches, dependencies, or .env files may be accidentally committed.',
      docUrl: 'https://docs.github.com/en/get-started/git-basics/ignoring-files',
    });
  }

  // 2. Root organization (6 pts)
  // Exclude standard community/meta files so repos aren't penalized for files RepoPilot recommends.
  const STANDARD_ROOT_META_REGEX =
    /^(\.github|\.gitignore|\.gitattributes|\.editorconfig|\.prettierrc.*|\.eslintrc.*|readme(\.[a-z0-9]+)?|license(\.[a-z0-9]+)?|licence(\.[a-z0-9]+)?|copying(\.[a-z0-9]+)?|contributing(\.[a-z0-9]+)?|code_of_conduct(\.[a-z0-9]+)?|security(\.[a-z0-9]+)?|changelog(\.[a-z0-9]+)?|changes(\.[a-z0-9]+)?|history(\.[a-z0-9]+)?|release_notes(\.[a-z0-9]+)?)$/i;
  const projectRootEntries = summary.topLevelEntries.filter(
    (entry) => !STANDARD_ROOT_META_REGEX.test(entry),
  );
  const rootCount = projectRootEntries.length;
  const totalRootCount = summary.topLevelEntries.length;
  const hasLogicalFolders = summary.topLevelEntries.some((entry) =>
    [
      'src',
      'lib',
      'app',
      'pkg',
      'cmd',
      'docs',
      'tests',
      'test',
      'packages',
      'crates',
      'include',
    ].includes(entry.toLowerCase()),
  );
  if (summary.totalFiles === 0) {
    checks.push({
      id: 'struct-organization',
      category: 'structure',
      title: 'Repository organization',
      status: 'inconclusive',
      maxPoints: 6,
      earnedPoints: 0,
      summary: 'No files detected in the repository tree.',
      reason: 'Cannot evaluate directory organization on an empty tree.',
    });
  } else if (rootCount <= 18 && (hasLogicalFolders || summary.totalFiles <= 10)) {
    checks.push({
      id: 'struct-organization',
      category: 'structure',
      title: 'Repository organization',
      status: 'pass',
      maxPoints: 6,
      earnedPoints: 6,
      summary: `${rootCount} project entries at root (${totalRootCount} total including standard docs/meta) across ${summary.totalFiles} files.`,
      reason:
        'Repository root looks clean and approachable. Standard community files are excluded from clutter counts.',
      evidence: summary.topLevelEntries.slice(0, 12).join(', '),
    });
  } else if (rootCount <= 28) {
    checks.push({
      id: 'struct-organization',
      category: 'structure',
      title: 'Repository organization',
      status: 'warn',
      maxPoints: 6,
      earnedPoints: 4,
      summary: `Repository root has ${rootCount} project entries (${totalRootCount} total).`,
      reason: 'Grouping related scripts, configs, or docs into folders can improve clarity.',
      evidence: summary.topLevelEntries.slice(0, 12).join(', '),
    });
  } else {
    checks.push({
      id: 'struct-organization',
      category: 'structure',
      title: 'Repository organization',
      status: 'warn',
      maxPoints: 6,
      earnedPoints: 2,
      summary: `Busy root directory (${rootCount} project entries, ${totalRootCount} total).`,
      reason:
        'Large flat root directories make it harder for contributors to navigate the project.',
    });
  }

  // 3. CHANGELOG.md (4 pts)
  if (f.changelog) {
    checks.push({
      id: 'struct-changelog',
      category: 'structure',
      title: 'Changelog / release notes',
      status: 'pass',
      maxPoints: 4,
      earnedPoints: 4,
      summary: `Found ${f.changelog}.`,
      reason: 'Helps users track breaking changes, features, and fixes across versions.',
      evidence: f.changelog,
    });
  } else if (isSmallProject) {
    checks.push({
      id: 'struct-changelog',
      category: 'structure',
      title: 'Changelog / release notes',
      status: 'not_applicable',
      maxPoints: 4,
      earnedPoints: 0,
      summary: 'Optional for small or early-stage projects.',
      reason:
        'Small projects can rely on commit history or GitHub Releases until versioning matures.',
    });
  } else {
    checks.push({
      id: 'struct-changelog',
      category: 'structure',
      title: 'Changelog / release notes',
      status: 'warn',
      maxPoints: 4,
      earnedPoints: 1,
      summary: 'No CHANGELOG.md detected.',
      reason: 'Documenting notable changes makes upgrading safer for downstream users.',
      docUrl: 'https://keepachangelog.com/',
    });
  }

  // 4. SECURITY.md (4 pts)
  if (f.security) {
    checks.push({
      id: 'struct-security',
      category: 'structure',
      title: 'Security policy (SECURITY.md)',
      status: 'pass',
      maxPoints: 4,
      earnedPoints: 4,
      summary: `Found ${f.security}.`,
      reason: 'Gives researchers a private, clear channel to report vulnerabilities.',
      evidence: f.security,
    });
  } else if (isSmallProject || isDocsOnly) {
    checks.push({
      id: 'struct-security',
      category: 'structure',
      title: 'Security policy (SECURITY.md)',
      status: 'not_applicable',
      maxPoints: 4,
      earnedPoints: 0,
      summary: 'Optional for small or documentation-only repositories.',
      reason:
        'Consider adding SECURITY.md once the project gains external users or handles sensitive data.',
    });
  } else {
    checks.push({
      id: 'struct-security',
      category: 'structure',
      title: 'Security policy (SECURITY.md)',
      status: 'warn',
      maxPoints: 4,
      earnedPoints: 1,
      summary: 'No SECURITY.md detected.',
      reason:
        'A security policy explains how to responsibly report vulnerabilities instead of opening public issues.',
      docUrl:
        'https://docs.github.com/en/code-security/getting-started/adding-a-security-policy-to-your-repository',
    });
  }

  // --- CONTRIBUTION READINESS (15 pts) ---

  // 5. CONTRIBUTING.md (5 pts)
  if (f.contributing) {
    checks.push({
      id: 'contrib-guide',
      category: 'contribution',
      title: 'Contribution guidelines',
      status: 'pass',
      maxPoints: 5,
      earnedPoints: 5,
      summary: `Found ${f.contributing}.`,
      reason: 'Clear contribution instructions lower the barrier for first-time contributors.',
      evidence: f.contributing,
    });
  } else if (hasReadmeContributingSection) {
    checks.push({
      id: 'contrib-guide',
      category: 'contribution',
      title: 'Contribution guidelines',
      status: 'warn',
      maxPoints: 5,
      earnedPoints: 3,
      summary: 'Contributing section exists in README, but no standalone CONTRIBUTING.md.',
      reason: 'GitHub surfaces CONTRIBUTING.md automatically on new issues and pull requests.',
    });
  } else {
    checks.push({
      id: 'contrib-guide',
      category: 'contribution',
      title: 'Contribution guidelines',
      status: isSmallProject ? 'warn' : 'fail',
      maxPoints: 5,
      earnedPoints: 0,
      summary: 'No CONTRIBUTING.md or contributing section found.',
      reason:
        'Even a short guide helps contributors understand how to report bugs, run tests, and send PRs.',
      docUrl:
        'https://docs.github.com/en/communities/setting-up-your-project-for-healthy-contributions/setting-guidelines-for-repository-contributors',
    });
  }

  // 6. CODE_OF_CONDUCT.md (3 pts)
  if (f.codeOfConduct) {
    checks.push({
      id: 'contrib-coc',
      category: 'contribution',
      title: 'Code of conduct',
      status: 'pass',
      maxPoints: 3,
      earnedPoints: 3,
      summary: `Found ${f.codeOfConduct}.`,
      reason: 'Sets welcoming expectations for community interactions.',
      evidence: f.codeOfConduct,
    });
  } else if (isSmallProject) {
    checks.push({
      id: 'contrib-coc',
      category: 'contribution',
      title: 'Code of conduct',
      status: 'not_applicable',
      maxPoints: 3,
      earnedPoints: 0,
      summary: 'Optional for small personal or learning repositories.',
      reason: 'Adding a code of conduct becomes important as your contributor community grows.',
    });
  } else {
    checks.push({
      id: 'contrib-coc',
      category: 'contribution',
      title: 'Code of conduct',
      status: 'warn',
      maxPoints: 3,
      earnedPoints: 1,
      summary: 'No CODE_OF_CONDUCT.md detected.',
      reason: 'A code of conduct helps keep discussions respectful and welcoming.',
      docUrl:
        'https://docs.github.com/en/communities/setting-up-your-project-for-healthy-contributions/adding-a-code-of-conduct-to-your-project',
    });
  }

  // 7. Issue templates (4 pts)
  if (!repo.has_issues) {
    checks.push({
      id: 'contrib-issue-template',
      category: 'contribution',
      title: 'Issue templates',
      status: 'not_applicable',
      maxPoints: 4,
      earnedPoints: 0,
      summary: 'Issues are disabled on this repository.',
      reason: 'Issue templates are not applicable when GitHub Issues are turned off.',
    });
  } else if (f.issueTemplate) {
    checks.push({
      id: 'contrib-issue-template',
      category: 'contribution',
      title: 'Issue templates',
      status: 'pass',
      maxPoints: 4,
      earnedPoints: 4,
      summary: 'Issue template configuration detected.',
      reason: 'Structured templates lead to reproducible bug reports and clearer feature requests.',
      evidence: f.issueTemplate,
    });
  } else {
    checks.push({
      id: 'contrib-issue-template',
      category: 'contribution',
      title: 'Issue templates',
      status: isSmallProject ? 'warn' : 'fail',
      maxPoints: 4,
      earnedPoints: isSmallProject ? 1 : 0,
      summary: 'No GitHub issue templates found.',
      reason: 'Templates prompt reporters for versions, steps to reproduce, and expected behavior.',
      docUrl:
        'https://docs.github.com/en/communities/using-templates-to-encourage-useful-issues-and-pull-requests/configuring-issue-templates-for-your-repository',
    });
  }

  // 8. PR template (3 pts)
  if (f.prTemplate) {
    checks.push({
      id: 'contrib-pr-template',
      category: 'contribution',
      title: 'Pull request template',
      status: 'pass',
      maxPoints: 3,
      earnedPoints: 3,
      summary: 'Pull request template detected.',
      reason: 'PR checklists remind contributors to summarize changes and run tests.',
      evidence: f.prTemplate,
    });
  } else {
    checks.push({
      id: 'contrib-pr-template',
      category: 'contribution',
      title: 'Pull request template',
      status: 'warn',
      maxPoints: 3,
      earnedPoints: isSmallProject ? 1 : 0,
      summary: 'No pull request template found.',
      reason: 'A lightweight PR template streamlines reviews and keeps descriptions consistent.',
      docUrl:
        'https://docs.github.com/en/communities/using-templates-to-encourage-useful-issues-and-pull-requests/creating-a-pull-request-template-for-your-repository',
    });
  }

  return checks;
}
