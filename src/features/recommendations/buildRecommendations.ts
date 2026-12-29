import type { CheckResult, Priority, Recommendation } from '../../types/analysis';

const CHECK_GUIDANCE: Record<
  string,
  { whyItMatters: string; solution: string; templateId?: string }
> = {
  'readme-exists': {
    whyItMatters:
      'The README is the first thing developers see and drives adoption, stars, and contributions.',
    solution:
      'Add a concise README.md at the repository root covering purpose, installation, usage, and license.',
    templateId: 'readme',
  },
  'readme-intro': {
    whyItMatters:
      'Clear opening context stops readers from bouncing before understanding your project.',
    solution:
      'Write 1–3 sentences directly under your H1 title explaining what the project does and who benefits.',
    templateId: 'readme',
  },
  'readme-install': {
    whyItMatters:
      'Missing setup steps create immediate friction for anyone wanting to try your code.',
    solution:
      'Add an Installation section listing prerequisites and exact copy-pasteable commands.',
    templateId: 'readme',
  },
  'readme-usage': {
    whyItMatters: 'A concrete example demonstrates value far faster than prose descriptions alone.',
    solution:
      'Add a Usage section with a minimal working command or code snippet and expected output.',
    templateId: 'readme',
  },
  'readme-features': {
    whyItMatters:
      'Scannable bullet lists help busy developers compare and evaluate your repository quickly.',
    solution: 'Add a short Features section highlighting the 3–6 most important capabilities.',
    templateId: 'readme',
  },
  'readme-visuals': {
    whyItMatters: 'Screenshots, GIFs, or live demo links make apps and tools immediately tangible.',
    solution:
      'Embed a screenshot or link to a live demo/playground (optional for pure backend libraries).',
  },
  'readme-structure': {
    whyItMatters:
      'Clean Markdown heading order improves readability, GitHub auto-TOC generation, and screen-reader navigation.',
    solution:
      'Use sequential heading levels (H1 → H2 → H3) and include links to docs, contributing, or license notes.',
    templateId: 'readme',
  },
  'struct-gitignore': {
    whyItMatters:
      'Prevents accidentally committing local dependencies, build artifacts, or sensitive .env files.',
    solution:
      'Add a stack-appropriate .gitignore at the repository root (see GitHub’s gitignore templates).',
    templateId: 'gitignore',
  },
  'struct-organization': {
    whyItMatters:
      'Predictable folder structure reduces onboarding time for new readers and contributors.',
    solution:
      'Group source code, tests, docs, and config files into clear top-level directories (src/, docs/, tests/).',
  },
  'struct-changelog': {
    whyItMatters: 'Downstream users need to see breaking changes and fixes before upgrading.',
    solution:
      'Maintain a CHANGELOG.md following Keep a Changelog format or publish structured GitHub Releases.',
    templateId: 'changelog',
  },
  'struct-security': {
    whyItMatters:
      'Gives security researchers a private, responsible channel instead of posting exploits in public issues.',
    solution:
      'Add a SECURITY.md describing supported versions and how to report vulnerabilities privately.',
    templateId: 'security',
  },
  'license-file': {
    whyItMatters:
      'Without a license, default copyright restricts others from legally using, modifying, or sharing your code.',
    solution:
      'Decide on the license terms that match your goals (e.g., via choosealicense.com) and commit a LICENSE file yourself.',
  },
  'license-recognized': {
    whyItMatters:
      'Standard SPDX identifiers help tools, companies, and contributors understand legal reuse terms reliably.',
    solution:
      'Verify that your LICENSE file uses unmodified standard text or explicitly document dual/custom licensing terms.',
  },
  'meta-description': {
    whyItMatters:
      'GitHub search results, social previews, and repo cards prominently display the repository description.',
    solution:
      'Edit the repository About panel on GitHub and add a concise one-sentence description.',
  },
  'meta-topics': {
    whyItMatters:
      'Topics connect your repository to relevant GitHub explore pages and search filters.',
    solution:
      'Add 3–6 lowercase topic tags in the repository About panel (language, domain, framework, use case).',
  },
  'meta-homepage': {
    whyItMatters:
      'Linking a live site or docs URL gives visitors one-click access to try or read more.',
    solution:
      'Set the Website field in the repository About panel to your documentation or live deployment URL.',
  },
  'meta-maintenance': {
    whyItMatters:
      'Older repositories often leave visitors wondering if the project is finished, stable, or abandoned.',
    solution:
      'Add a brief maintenance status note in your README (or archive the repo on GitHub if completed).',
  },
  'contrib-guide': {
    whyItMatters:
      'GitHub automatically links CONTRIBUTING.md on new issues and PRs, saving maintainers repeated answers.',
    solution:
      'Add a CONTRIBUTING.md explaining local setup, testing commands, and PR expectations.',
    templateId: 'contributing',
  },
  'contrib-coc': {
    whyItMatters:
      'Helps maintain welcoming, constructive discussions as your contributor base grows.',
    solution:
      'Add a CODE_OF_CONDUCT.md such as the Contributor Covenant or a concise team conduct note.',
    templateId: 'coc',
  },
  'contrib-issue-template': {
    whyItMatters:
      'Structured issue forms capture reproduction steps upfront instead of back-and-forth comments.',
    solution:
      'Add YAML templates under .github/ISSUE_TEMPLATE/ for bug reports and feature requests.',
    templateId: 'issueTemplate',
  },
  'contrib-pr-template': {
    whyItMatters:
      'Lightweight PR checklists remind contributors to summarize changes and run checks before review.',
    solution:
      'Add .github/PULL_REQUEST_TEMPLATE.md with summary, linked issue, and test verification boxes.',
    templateId: 'prTemplate',
  },
  'links-syntax': {
    whyItMatters: 'Malformed or unsafe URI schemes break navigation and pose security risks.',
    solution:
      'Review the Links tab in Detailed Checks and fix empty URLs or disallowed URI schemes.',
  },
  'links-internal': {
    whyItMatters:
      'Broken internal paths or heading anchors lead readers to 404 pages inside your own repo.',
    solution:
      'Update outdated relative file paths and `#heading` anchors to match current filenames and headings.',
  },
  'links-external': {
    whyItMatters: 'Dead external links erode trust in documentation and tutorials.',
    solution:
      'Replace or remove external links that returned HTTP 404/410; manually check any CORS-inconclusive links.',
  },
};

const PRIORITY_ORDER: Record<Priority, number> = {
  high: 0,
  medium: 1,
  low: 2,
};

export function buildRecommendations(checks: CheckResult[]): Recommendation[] {
  const recs: Recommendation[] = [];

  for (const check of checks) {
    if (check.status !== 'fail' && check.status !== 'warn') continue;
    const lostPoints = check.maxPoints - check.earnedPoints;
    if (lostPoints <= 0) continue;

    const guidance = CHECK_GUIDANCE[check.id] ?? {
      whyItMatters: check.reason,
      solution: 'Review the check details and address the reported gap.',
    };

    const priority: Priority =
      check.status === 'fail' && check.maxPoints >= 4
        ? 'high'
        : check.status === 'fail' || lostPoints >= 3
          ? 'medium'
          : 'low';

    recs.push({
      id: `rec-${check.id}`,
      checkId: check.id,
      category: check.category,
      priority,
      title: check.title,
      problem: check.summary,
      whyItMatters: guidance.whyItMatters,
      solution: guidance.solution,
      docUrl: check.docUrl,
      templateId: guidance.templateId,
    });
  }

  return recs.sort((a, b) => PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority]);
}
