# Changelog

All notable changes to RepoPilot are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/).

## [1.3.0] - 2026-12-29

### Added

- **Shareable Compare URLs** (`#/compare?a=owner/repo&b=owner/repo`): Syncs query params on submit, auto-runs comparison when opened directly, and includes a **Copy share link** button.
- **Engineering Signals (Informational)**: Detects CI workflows, test suites, Dependabot/Renovate configs, `.editorconfig`, and `.github/funding.yml` — displayed on the Results Dashboard, Compare table, and JSON exports without affecting the 100-point rubric.
- **Optional Session-Only GitHub Token**: Added an in-memory-only token field on the Privacy page (never stored in `localStorage`/`sessionStorage`, cleared on reload) to raise GitHub's API limit from 60 to 5,000 req/hr for power users.

## [1.2.0] - 2026-12-29

### Added

- **Chrome Extension (Manifest V3)** in `extension/` (packaged as `repopilot-chrome-extension-v1.2.0.zip` in GitHub Releases):
  - Shadow-DOM-isolated live grade pill injected directly into public GitHub repository headers.
  - Compact popup dashboard with live category breakdown, refresh button, manual repo lookup, and one-click link to the full web report.
  - Read-only public GitHub API checks with 10-minute `chrome.storage.local` caching and generated 16×16, 48×48, and 128×128 PNG icons.

## [1.1.0] - 2026-12-29

### Added

- Side-by-side **Compare** page (`#/compare`) to evaluate two public GitHub repositories across overall score, grade, license, activity, and all 6 categories.
- Route-level code-splitting with `React.lazy` and `Suspense` to keep the initial bundle lightweight.
- Direct **Download** button inside the template preview modal to save missing documentation files cleanly.

### Changed

- Mobile layout polish for hero badges and recommendation cards, scroll-to-top restoration on navigation, and stronger light-mode button contrast.

## [1.0.0] - 2026-12-29

### Added

- Client-side React + TypeScript + Vite + Tailwind CSS v4 web application with dark-first and light themes.
- Strict GitHub URL parser rejecting non-GitHub hosts, credentials, and unsafe schemes.
- Read-only GitHub REST API service with 10-minute in-memory TTL cache, timeout handling, and rate-limit detection.
- Independent, fault-isolated analyzers for Repository Metadata, README AST structure, License detection, Project Structure & Contribution Readiness, and Documentation Link Health.
- Transparent 100-point scoring rubric with normalization for N/A and inconclusive checks.
- Prioritized recommendations and copyable Markdown/YAML templates in an accessible native `<dialog>` modal.
- Markdown, JSON, and HTML-escaped printable HTML report exports.
- Optional metadata-only local analysis history with opt-out and clear controls.
- Offline Vitest unit & integration test suite and GitHub Actions CI + GitHub Pages deployment workflows.
