import type { TemplateItem } from '../../types/analysis';

export function buildTemplates(repoName: string, owner: string): Record<string, TemplateItem> {
  const safeName = repoName || 'my-project';
  const safeOwner = owner || 'your-username';

  return {
    readme: {
      id: 'readme',
      filename: 'README.md',
      title: 'Project README Template',
      description:
        'Clean, structured README covering purpose, installation, usage, contributing, and license.',
      content: `# ${safeName}

One clear sentence describing what ${safeName} does and who it helps.

## Features

- Feature 1 — concise benefit
- Feature 2 — concise benefit
- Feature 3 — concise benefit

## Demo / Screenshot

<!-- Replace with a real screenshot or live demo URL -->
![${safeName} screenshot](./docs/screenshot.png)

## Installation

\`\`\`bash
git clone https://github.com/${safeOwner}/${safeName}.git
cd ${safeName}
# Install dependencies for your stack (e.g. npm install / pip install -e .)
\`\`\`

## Usage

\`\`\`bash
# Add a minimal runnable example here
\`\`\`

## Contributing

Contributions are welcome! Please read [CONTRIBUTING.md](./CONTRIBUTING.md) before opening a pull request.

## License

State the license you have selected for this project (for example, see [LICENSE](./LICENSE)).
`,
    },
    contributing: {
      id: 'contributing',
      filename: 'CONTRIBUTING.md',
      title: 'Contributing Guidelines',
      description:
        'Short guide explaining how to report bugs, set up the project, and submit pull requests.',
      content: `# Contributing to ${safeName}

Thank you for your interest in contributing to ${safeName}!

## Reporting Bugs

- Search existing issues before opening a new one.
- Include steps to reproduce, expected behavior, actual behavior, and environment details.

## Proposing Features

Open a feature request describing the problem you want to solve and a brief outline of your idea.

## Pull Request Workflow

1. Fork the repository and create a branch from \`main\`.
2. Make focused, well-documented changes.
3. Add or update tests where relevant.
4. Run the test suite and linter locally before pushing.
5. Open a pull request summarizing what changed and why.

## Code of Conduct

Please follow our [Code of Conduct](./CODE_OF_CONDUCT.md) in all project spaces.
`,
    },
    coc: {
      id: 'coc',
      filename: 'CODE_OF_CONDUCT.md',
      title: 'Code of Conduct (Contributor Covenant summary)',
      description: 'Welcoming baseline expectations for respectful collaboration.',
      content: `# Code of Conduct

## Our Pledge

We pledge to make participation in ${safeName} a respectful, harassment-free experience for everyone, regardless of experience level, background, or identity.

## Expected Behavior

- Use welcoming and inclusive language.
- Be respectful of differing viewpoints and constructive in code reviews.
- Focus on what is best for the community and project.

## Unacceptable Behavior

- Harassment, personal attacks, trolling, or insulting comments.
- Publishing private information without explicit permission.

## Enforcement

Report unacceptable behavior privately to the project maintainers. Maintainers may remove comments, lock threads, or restrict participation as needed to protect the community.

*Tip: For a complete standardized policy, consider adopting [Contributor Covenant v2.1](https://www.contributor-covenant.org/).*
`,
    },
    security: {
      id: 'security',
      filename: 'SECURITY.md',
      title: 'Security Policy',
      description: 'Private reporting instructions for security vulnerabilities.',
      content: `# Security Policy

## Supported Versions

| Version | Supported |
| ------- | --------- |
| latest  | Yes       |

## Reporting a Vulnerability

Please **do not** open a public GitHub issue for security vulnerabilities.

Instead, report vulnerabilities privately using one of the following:
- GitHub Private Vulnerability Reporting (Security tab → Advisories → Report a vulnerability)
- Maintainer contact email: \`security@example.com\` *(replace with your real contact)*

Include a clear description, reproduction steps, and potential impact. We aim to acknowledge reports within 72 hours.
`,
    },
    changelog: {
      id: 'changelog',
      filename: 'CHANGELOG.md',
      title: 'Changelog (Keep a Changelog format)',
      description: 'Track notable features, fixes, and breaking changes per release.',
      content: `# Changelog

All notable changes to ${safeName} will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added
- Describe new features here.

### Changed
- Describe updates to existing behavior here.

### Fixed
- Describe bug fixes here.

## [1.0.0] - YYYY-MM-DD

### Added
- Initial public release.
`,
    },
    issueTemplate: {
      id: 'issueTemplate',
      filename: '.github/ISSUE_TEMPLATE/bug_report.yml',
      title: 'GitHub Bug Report Form',
      description: 'Structured YAML issue form for reproducible bug reports.',
      content: `name: Bug report
description: Report a reproducible bug or unexpected behavior
labels: ["bug"]
body:
  - type: textarea
    id: description
    attributes:
      label: What happened?
      description: A clear and concise description of the bug.
    validations:
      required: true
  - type: textarea
    id: steps
    attributes:
      label: Steps to reproduce
      placeholder: |
        1. Go to '...'
        2. Run '...'
        3. See error '...'
    validations:
      required: true
  - type: textarea
    id: expected
    attributes:
      label: Expected behavior
    validations:
      required: true
  - type: input
    id: environment
    attributes:
      label: Environment
      placeholder: OS, browser/runtime version, commit/release
`,
    },
    prTemplate: {
      id: 'prTemplate',
      filename: '.github/PULL_REQUEST_TEMPLATE.md',
      title: 'Pull Request Template',
      description: 'Checklist reminding contributors to describe changes and verify tests.',
      content: `## Summary

Briefly explain what this pull request changes and why.

## Related Issue

Closes #

## Verification

- [ ] Tests pass locally
- [ ] Linter / typecheck passes
- [ ] Documentation updated if behavior changed
`,
    },
    gitignore: {
      id: 'gitignore',
      filename: '.gitignore',
      title: 'Starter .gitignore',
      description: 'Common ignore rules for logs, environment files, OS clutter, and build output.',
      content: `# Dependencies & build artifacts
node_modules/
dist/
build/
__pycache__/
*.pyc
target/

# Local environment & secrets
.env
.env.*
!.env.example

# Logs & OS files
*.log
.DS_Store
Thumbs.db
`,
    },
  };
}
