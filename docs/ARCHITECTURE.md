# RepoPilot Architecture

RepoPilot is a static, client-side TypeScript application designed for simplicity, transparency, and privacy.

## High-Level Pipeline

1. **URL Validation (`src/utils/url.ts`)** — Accepts only public GitHub repository URLs or `owner/repo` shorthand.
2. **GitHub REST Client (`src/services/github/`)** — Makes 3–4 read-only calls (`repo`, `git/trees?recursive=1`, `readme`, and conditionally `contents/<license>`), validates payloads at runtime, tracks rate-limit headers, and caches responses in memory for 10 minutes.
3. **Orchestrator (`src/features/orchestrator.ts`)** — Runs independent analyzers inside fault-isolated boundaries (`Promise.allSettled`) so a partial error never crashes the full report.
4. **Analyzers (`src/features/<domain>/`)**
   - `repository/` — Metadata & maintenance signals (15 pts)
   - `readme/` — `remark` AST parser checking sections, intro, examples, visuals, and heading hierarchy (25 pts)
   - `license/` — GitHub SPDX + fallback heuristic header detection (15 pts)
   - `structure/` — Archetype detection, `.gitignore`, root organization, changelog, security policy (20 pts), plus contribution readiness (15 pts)
   - `links/` — Local path/anchor verification + bounded, CORS-aware external probes (10 pts)
5. **Scoring Engine (`src/features/scoring/scoreEngine.ts`)** — Excludes `not_applicable` and `inconclusive` checks from the denominator and computes:
   `normalizedScore = round((earnedPoints / applicableMaxPoints) * 100)`
6. **Recommendations & Exporters (`src/features/recommendations/`, `src/features/export/`)** — Maps failed/warning checks to actionable guidance, copyable templates, and local `.md`, `.json`, and HTML-escaped `.html` downloads.

## Static Hosting Compatibility

- Vite uses relative `base: './'` (overridable via `VITE_BASE_PATH`).
- Routing uses `HashRouter`, so deep links work cleanly on GitHub Pages, Cloudflare Pages, and local previews without server rewrites.
