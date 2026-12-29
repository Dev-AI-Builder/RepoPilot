import type { CheckResult } from '../../types/analysis';
import type { GitHubRepo } from '../../types/github';
import { formatRelativeAge } from '../../utils/format';

export function analyzeRepositoryMetadata(repo: GitHubRepo, now = Date.now()): CheckResult[] {
  const checks: CheckResult[] = [];

  // 1. Description (6 pts)
  const desc = repo.description?.trim() ?? '';
  if (desc.length >= 20) {
    checks.push({
      id: 'meta-description',
      category: 'metadata',
      title: 'Repository description',
      status: 'pass',
      maxPoints: 6,
      earnedPoints: 6,
      summary: 'Clear repository description is configured.',
      reason:
        'A concise description helps developers immediately understand what the project does.',
      evidence: desc,
      docUrl:
        'https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-readmes',
    });
  } else if (desc.length > 0) {
    checks.push({
      id: 'meta-description',
      category: 'metadata',
      title: 'Repository description',
      status: 'warn',
      maxPoints: 6,
      earnedPoints: 3,
      summary: 'Description is very brief.',
      reason:
        'Expanding the description to one clear sentence improves discoverability in search results.',
      evidence: desc,
    });
  } else {
    checks.push({
      id: 'meta-description',
      category: 'metadata',
      title: 'Repository description',
      status: 'fail',
      maxPoints: 6,
      earnedPoints: 0,
      summary: 'Repository description is missing.',
      reason: 'Visitors and search users cannot quickly tell what this repository offers.',
    });
  }

  // 2. Topics (4 pts)
  const topics = Array.isArray(repo.topics) ? repo.topics : [];
  if (topics.length >= 3) {
    checks.push({
      id: 'meta-topics',
      category: 'metadata',
      title: 'Repository topics',
      status: 'pass',
      maxPoints: 4,
      earnedPoints: 4,
      summary: `${topics.length} topic tags configured.`,
      reason: 'Relevant topics improve discoverability on GitHub.',
      evidence: topics.join(', '),
    });
  } else if (topics.length > 0) {
    checks.push({
      id: 'meta-topics',
      category: 'metadata',
      title: 'Repository topics',
      status: 'warn',
      maxPoints: 4,
      earnedPoints: 2,
      summary: `Only ${topics.length} topic tag${topics.length === 1 ? '' : 's'} configured.`,
      reason: 'Adding 3–6 focused topics helps contributors find the repository.',
      evidence: topics.join(', '),
    });
  } else {
    checks.push({
      id: 'meta-topics',
      category: 'metadata',
      title: 'Repository topics',
      status: 'warn',
      maxPoints: 4,
      earnedPoints: 0,
      summary: 'No repository topics configured.',
      reason: 'Topics make repositories easier to categorize and discover.',
      docUrl:
        'https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/classifying-your-repository-with-topics',
    });
  }

  // 3. Homepage / URL (2 pts)
  const homepage = repo.homepage?.trim() ?? '';
  if (homepage) {
    checks.push({
      id: 'meta-homepage',
      category: 'metadata',
      title: 'Project homepage or docs URL',
      status: 'pass',
      maxPoints: 2,
      earnedPoints: 2,
      summary: 'Homepage or documentation link is set.',
      reason: 'Linking directly to live docs or a demo saves visitors time.',
      evidence: homepage,
    });
  } else {
    checks.push({
      id: 'meta-homepage',
      category: 'metadata',
      title: 'Project homepage or docs URL',
      status: 'warn',
      maxPoints: 2,
      earnedPoints: 1,
      summary: 'No homepage URL configured (optional).',
      reason: 'Optional for small libraries, though adding docs or a live demo URL helps users.',
    });
  }

  // 4. Activity / Maintenance signal (3 pts)
  if (repo.archived) {
    checks.push({
      id: 'meta-maintenance',
      category: 'metadata',
      title: 'Repository activity',
      status: 'not_applicable',
      maxPoints: 3,
      earnedPoints: 0,
      summary: 'Repository is archived (read-only).',
      reason: 'Activity scoring is skipped for archived repositories.',
      evidence: `Last push: ${formatRelativeAge(repo.pushed_at, now)}`,
    });
  } else {
    const pushedMs = new Date(repo.pushed_at).getTime();
    const ageDays = Number.isNaN(pushedMs) ? Infinity : Math.max(0, (now - pushedMs) / 86_400_000);
    if (!Number.isFinite(ageDays)) {
      checks.push({
        id: 'meta-maintenance',
        category: 'metadata',
        title: 'Repository activity',
        status: 'inconclusive',
        maxPoints: 3,
        earnedPoints: 0,
        summary: 'Last update timestamp was unavailable.',
        reason: 'Could not determine repository activity from the GitHub API response.',
      });
    } else if (ageDays <= 180) {
      checks.push({
        id: 'meta-maintenance',
        category: 'metadata',
        title: 'Repository activity',
        status: 'pass',
        maxPoints: 3,
        earnedPoints: 3,
        summary: `Updated ${formatRelativeAge(repo.pushed_at, now)}.`,
        reason: 'Recent commits suggest the project is actively maintained.',
      });
    } else if (ageDays <= 540) {
      checks.push({
        id: 'meta-maintenance',
        category: 'metadata',
        title: 'Repository activity',
        status: 'warn',
        maxPoints: 3,
        earnedPoints: 2,
        summary: `Last push was ${formatRelativeAge(repo.pushed_at, now)}.`,
        reason:
          'Less recent activity does not mean broken code, but a status note helps new users.',
      });
    } else {
      checks.push({
        id: 'meta-maintenance',
        category: 'metadata',
        title: 'Repository activity',
        status: 'warn',
        maxPoints: 3,
        earnedPoints: 1,
        summary: `Last push was ${formatRelativeAge(repo.pushed_at, now)}.`,
        reason:
          'Long periods without updates may signal a stable/finished project or an unmaintained one. Clarify status in README.',
      });
    }
  }

  return checks;
}
