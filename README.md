# RepoPilot

**Make Every Repository Better.**

[![CI](https://github.com/Dev-AI-Builder/RepoPilot/actions/workflows/ci.yml/badge.svg)](https://github.com/Dev-AI-Builder/RepoPilot/actions/workflows/ci.yml)
[![Deploy to GitHub Pages](https://github.com/Dev-AI-Builder/RepoPilot/actions/workflows/deploy.yml/badge.svg)](https://github.com/Dev-AI-Builder/RepoPilot/actions/workflows/deploy.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-38bdf8.svg)](./LICENSE)

RepoPilot is an open-source, free-forever, privacy-first GitHub repository health analyzer. Enter any public GitHub repository URL to inspect its documentation, licensing, structure, contribution readiness, metadata, and link health — completely in your browser with no account, backend, or paid AI API required.

**[Live Demo](https://dev-ai-builder.github.io/RepoPilot/)** · [Chrome Extension Release](https://github.com/Dev-AI-Builder/RepoPilot/releases/latest)

## Features

- **Repository Metadata Analyzer:** Summarizes description, language, topics, default branch, stars, forks, open issues, age, and maintenance status (archived-aware).
- **README Analyzer:** Parses Markdown via AST (`remark`) to evaluate introduction, installation, usage, features, visuals, and heading hierarchy — never raw length alone.
- **License Detector:** Reads GitHub SPDX identifiers and heuristically inspects `LICENSE` text when GitHub returns `NOASSERTION`. Never auto-assigns a license.
- **Project Structure Checker:** Adapts expectations by project archetype (JavaScript/TS, Python, Rust, Go, Java, .NET, docs-only) so small or student repos are not unfairly penalized.
- **Documentation Link Checker:** Validates syntax, internal paths, and `#heading` anchors locally against the fetched repository tree; runs bounded, CORS-aware external probes and marks blocked hosts `Inconclusive`.
- **Side-by-Side Comparison:** Compare two public GitHub repositories simultaneously (`#/compare`) across overall score, license, activity, and category breakdown.
- **Transparent 100-Point Score:** Every category weight, deduction rationale, and normalization rule for `N/A` / `Inconclusive` checks is visible.
- **Recommendations & Templates:** Prioritized improvement suggestions paired with copyable and downloadable Markdown/YAML templates (`README.md`, `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `SECURITY.md`, `CHANGELOG.md`, issue/PR templates, `.gitignore`).
- **Report Exports:** Download reports as **Markdown**, **JSON**, or strictly escaped **Printable HTML**, or print directly from the browser.
- **Privacy-First Local History:** Optional metadata-only history in `localStorage` with a one-click clear control and opt-out toggle.

## Chrome Extension (Live Grades on GitHub)

See live RepoPilot health grades directly inside GitHub repository headers and inspect quick breakdowns from the toolbar popup.

1. Download **`repopilot-chrome-extension-v1.2.0.zip`** from the [latest GitHub Release](https://github.com/Dev-AI-Builder/RepoPilot/releases/latest) and unzip it (or load `extension/` directly).
2. Open `chrome://extensions`, enable **Developer mode**, click **Load unpacked**, and select the folder containing `manifest.json`.

See [extension/README.md](./extension/README.md) for permissions details.

## Installation

### Prerequisites

- Node.js 20+ (tested with Node 22)
- npm 10+

### Local Setup

```bash
git clone https://github.com/Dev-AI-Builder/RepoPilot.git
cd RepoPilot
npm install
npm run dev
```

## Usage

1. Open RepoPilot in your browser.
2. Paste a public GitHub repository URL (for example `https://github.com/vitejs/vite` or `vitejs/vite`).
3. Review the live step-by-step progress screen.
4. Explore the **Results Dashboard**, filter every rule in **Detailed Checks**, copy templates for missing documentation, and export as Markdown, JSON, or HTML.

### Common Scripts

```bash
npm run typecheck    # Run strict TypeScript check
npm run lint         # Run ESLint (with security rules)
npm run format:check # Verify Prettier formatting
npm test             # Run Vitest unit & integration tests (offline fixtures)
npm run build        # Build production bundle into dist/
```

## Documentation

- [Architecture & Extension Guide](./docs/ARCHITECTURE.md)
- [Contributing Guidelines](./CONTRIBUTING.md)
- [Code of Conduct](./CODE_OF_CONDUCT.md)
- [Security Policy](./SECURITY.md)
- [Changelog](./CHANGELOG.md)

## Limitations

- Public repositories only in v1.0.0.
- Unauthenticated GitHub API requests share a 60 requests/hour/IP quota (RepoPilot uses 3–4 requests per repo and caches results in memory for 10 minutes).
- Browser CORS rules prevent verifying every external link client-side; blocked checks are transparently labeled `Inconclusive` and excluded from score penalties.
- RepoPilot measures repository hygiene and documentation, **not** source-code security or software quality.

## Roadmap

- Standalone CLI and GitHub Action for PR checks
- Multi-repo health dashboards & history export
- Community-defined rule packs
- Optional self-hosted link-check proxy

## Contributing

Contributions are welcome! Please read [CONTRIBUTING.md](./CONTRIBUTING.md) before opening a pull request.

## License

MIT License — see [LICENSE](./LICENSE) for details.
