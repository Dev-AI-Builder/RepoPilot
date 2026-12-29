# RepoPilot Chrome Extension (v1.2.0)

See **live RepoPilot health grades** directly on public GitHub repositories, plus a quick popup breakdown with one-click access to the full web report.

## Features

- **Live Grade Pill on GitHub:** Automatically displays a compact, color-coded health grade badge (`RepoPilot 89 · A-`) inside every public repository header — isolated with Shadow DOM so it never breaks GitHub styles.
- **Interactive Popup:** Click the RepoPilot toolbar icon on any GitHub repo (or type any `owner/repo`) to view the score, grade, license, pass/warn/fail counts, and all 6 category bars.
- **Full Report Link:** Jump straight to the detailed RepoPilot web dashboard (with templates, link checks, and exports).
- **Privacy & Quota Friendly:** Read-only public GitHub API calls only, cached locally for 10 minutes.

## Install Locally (Unpacked)

1. Download `repopilot-chrome-extension-v1.2.0.zip` from the [GitHub Releases](https://github.com/Dev-AI-Builder/RepoPilot/releases) page and unzip it (or use the `extension/` folder from this repo).
2. Open `chrome://extensions` in Chrome, Edge, or Brave.
3. Enable **Developer mode** (top right).
4. Click **Load unpacked** and select the extracted folder containing `manifest.json`.

## Permissions

- **`storage`:** Caches repository grades for 10 minutes so browsing doesn't drain GitHub's 60 req/hr public API limit.
- **`tabs`:** Reads the active tab URL when you open the popup so it automatically checks the repository you're viewing.
- **`https://github.com/*`:** Displays the live grade pill on public repository pages.
- **`https://api.github.com/*`:** Fetches read-only public repository metadata, file tree, and README.
