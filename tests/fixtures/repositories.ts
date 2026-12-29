import type { GitHubRepo, GitHubTreeEntry } from '../../src/types/github';

export const HEALTHY_REPO: GitHubRepo = {
  id: 1,
  name: 'awesome-cli',
  full_name: 'acme/awesome-cli',
  owner: {
    login: 'acme',
    avatar_url: 'https://avatars.githubusercontent.com/u/1?v=4',
    html_url: 'https://github.com/acme',
    type: 'Organization',
  },
  html_url: 'https://github.com/acme/awesome-cli',
  description: 'A fast, modular TypeScript CLI toolkit for local developer workflows.',
  homepage: 'https://acme.example.com/awesome-cli',
  language: 'TypeScript',
  topics: ['typescript', 'cli', 'devtools', 'open-source'],
  default_branch: 'main',
  license: {
    key: 'mit',
    name: 'MIT License',
    spdx_id: 'MIT',
    url: 'https://api.github.com/licenses/mit',
  },
  stargazers_count: 240,
  forks_count: 35,
  open_issues_count: 8,
  size: 512,
  archived: false,
  disabled: false,
  fork: false,
  private: false,
  has_issues: true,
  created_at: '2024-01-10T00:00:00.000Z',
  updated_at: '2026-12-20T00:00:00.000Z',
  pushed_at: '2026-12-20T00:00:00.000Z',
};

export const HEALTHY_TREE: GitHubTreeEntry[] = [
  { path: 'README.md', mode: '100644', type: 'blob', sha: 'a1' },
  { path: 'LICENSE', mode: '100644', type: 'blob', sha: 'a2' },
  { path: 'CONTRIBUTING.md', mode: '100644', type: 'blob', sha: 'a3' },
  { path: 'CODE_OF_CONDUCT.md', mode: '100644', type: 'blob', sha: 'a4' },
  { path: 'SECURITY.md', mode: '100644', type: 'blob', sha: 'a5' },
  { path: 'CHANGELOG.md', mode: '100644', type: 'blob', sha: 'a6' },
  { path: '.gitignore', mode: '100644', type: 'blob', sha: 'a7' },
  { path: 'package.json', mode: '100644', type: 'blob', sha: 'a8' },
  { path: 'src', mode: '040000', type: 'tree', sha: 't1' },
  { path: 'src/index.ts', mode: '100644', type: 'blob', sha: 'a9' },
  { path: 'docs', mode: '040000', type: 'tree', sha: 't2' },
  { path: 'docs/guide.md', mode: '100644', type: 'blob', sha: 'a10' },
  { path: '.github/ISSUE_TEMPLATE/bug_report.yml', mode: '100644', type: 'blob', sha: 'a11' },
  { path: '.github/PULL_REQUEST_TEMPLATE.md', mode: '100644', type: 'blob', sha: 'a12' },
];

export const HEALTHY_README = `# awesome-cli

A fast, modular TypeScript CLI toolkit that streamlines local developer workflows.

## Features

- Zero config defaults
- Fast execution

## Installation

\`\`\`bash
npm install -g awesome-cli
\`\`\`

## Usage

\`\`\`bash
awesome-cli run
\`\`\`

![Screenshot](https://example.com/screen.png)

Read the [full guide](./docs/guide.md) or jump to [Installation](#installation).

## Contributing

See [CONTRIBUTING.md](./CONTRIBUTING.md).

## License

MIT License — see [LICENSE](./LICENSE).
`;

export const MINIMAL_PY_REPO: GitHubRepo = {
  ...HEALTHY_REPO,
  id: 2,
  name: 'homework-helper',
  full_name: 'student/homework-helper',
  owner: { ...HEALTHY_REPO.owner, login: 'student', type: 'User' },
  html_url: 'https://github.com/student/homework-helper',
  description: null,
  homepage: null,
  language: 'Python',
  topics: [],
  license: null,
  stargazers_count: 1,
  forks_count: 0,
  open_issues_count: 0,
};

export const MINIMAL_PY_TREE: GitHubTreeEntry[] = [
  { path: 'requirements.txt', mode: '100644', type: 'blob', sha: 'p1' },
  { path: 'app.py', mode: '100644', type: 'blob', sha: 'p2' },
  { path: '.gitignore', mode: '100644', type: 'blob', sha: 'p3' },
];

export const MALICIOUS_README = `# <script>alert(1)</script>

Intro text that describes the repository clearly for testing XSS safety.

[bad](javascript:alert(1))
[missing](./does-not-exist.md)
[missing-anchor](#no-such-heading)
[empty]()
[external](https://cors-blocked.example.com/doc)
`;
