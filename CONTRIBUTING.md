# Contributing to RepoPilot

Thank you for helping make RepoPilot better!

## Getting Started

1. Fork the repository and clone your fork.
2. Install dependencies with `npm install`.
3. Create a feature branch from `main`.
4. Run `npm run dev` to preview changes locally.

## Quality Checks Before Opening a PR

```bash
npm run typecheck
npm run lint
npm run format:check
npm test
npm run build
```

## Adding or Updating Analysis Rules

- Analyzers live under `src/features/<area>/` and must remain pure, deterministic, and independent.
- Add offline fixtures under `tests/fixtures/` instead of calling the live GitHub API in unit tests.
- Ensure new check weights keep the 6 category totals equal to **100 points**.
- Never invent unavailable data, auto-assign licenses, or render unsanitized repository HTML.

## Reporting Bugs & Suggesting Features

Use the issue templates in `.github/ISSUE_TEMPLATE/`. Please follow our [Code of Conduct](./CODE_OF_CONDUCT.md).
