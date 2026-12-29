// RepoPilot Chrome Extension — MV3 Service Worker
// Read-only public GitHub API analyzer with 10-minute chrome.storage.local cache.

const API_BASE = 'https://api.github.com';
const CACHE_PREFIX = 'rp_cache:';
const CACHE_TTL_MS = 10 * 60 * 1000;
const MAX_CACHE_ITEMS = 40;
const FETCH_TIMEOUT_MS = 10000;

const RESERVED_OWNERS = new Set([
  'about',
  'blog',
  'collections',
  'contact',
  'customer-stories',
  'enterprise',
  'events',
  'explore',
  'features',
  'gist',
  'issues',
  'login',
  'marketplace',
  'new',
  'notifications',
  'organizations',
  'pricing',
  'pulls',
  'search',
  'security',
  'settings',
  'site',
  'sponsors',
  'topics',
  'trending',
]);

function parseRepoInput(input) {
  if (typeof input !== 'string') return null;
  const trimmed = input.trim();
  if (!trimmed || trimmed.length > 300) return null;

  let owner = '';
  let repo = '';

  if (!trimmed.includes('://') && !trimmed.includes('github.com')) {
    const parts = trimmed.replace(/^\/+|\/+$/g, '').split('/');
    if (parts.length !== 2) return null;
    [owner, repo] = parts;
  } else {
    let url;
    try {
      url = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
    } catch {
      return null;
    }
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
    const host = url.hostname.toLowerCase();
    if (host !== 'github.com' && host !== 'www.github.com') return null;
    const segs = url.pathname.split('/').filter(Boolean);
    if (segs.length < 2) return null;
    [owner, repo] = segs;
  }

  repo = repo.replace(/\.git$/i, '');
  if (!/^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$/.test(owner)) return null;
  if (!/^[A-Za-z0-9._-]{1,100}$/.test(repo) || repo === '.' || repo === '..') return null;
  if (RESERVED_OWNERS.has(owner.toLowerCase())) return null;
  return { owner, repo, fullName: `${owner}/${repo}` };
}

function scoreToGrade(score) {
  if (score >= 93) return 'A';
  if (score >= 86) return 'A-';
  if (score >= 80) return 'B+';
  if (score >= 73) return 'B';
  if (score >= 65) return 'C+';
  if (score >= 55) return 'C';
  if (score >= 40) return 'D';
  return 'F';
}

function decodeBase64Utf8(base64) {
  const binary = atob(String(base64).replace(/\s+/g, ''));
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  return new TextDecoder('utf-8', { fatal: false }).decode(bytes);
}

async function fetchJson(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      method: 'GET',
      headers: { Accept: 'application/vnd.github+json' },
      signal: controller.signal,
    });
    const remaining = res.headers.get('x-ratelimit-remaining');
    const reset = res.headers.get('x-ratelimit-reset');
    return {
      res,
      remaining: remaining ? Number(remaining) : null,
      reset: reset ? Number(reset) : null,
    };
  } finally {
    clearTimeout(timer);
  }
}

function evaluateHealth(repo, treeEntries, readmeExists, readmeText) {
  const blobs = treeEntries.filter((e) => e.type === 'blob').map((e) => e.path.toLowerCase());
  const rootFiles = new Set(blobs.filter((p) => !p.includes('/')));
  const topLevel = new Set(treeEntries.map((e) => e.path.split('/')[0]).filter(Boolean));
  const hasFile = (fn) => blobs.some(fn);

  const isDocsOnly =
    blobs.length > 0 &&
    blobs.filter((f) => /\.(md|mdx|rst|txt|adoc)$/.test(f)).length / blobs.length >= 0.7 &&
    !repo.language;
  const isSmall = blobs.length <= 12 && (repo.stargazers_count || 0) < 25;

  const categories = {
    documentation: { label: 'Documentation', earned: 0, max: 0 },
    structure: { label: 'Structure', earned: 0, max: 0 },
    licensing: { label: 'Licensing', earned: 0, max: 0 },
    metadata: { label: 'Metadata', earned: 0, max: 0 },
    contribution: { label: 'Contribution', earned: 0, max: 0 },
    links: { label: 'Link Safety', earned: 0, max: 0 },
  };
  const counts = { pass: 0, warn: 0, fail: 0, na: 0 };

  const record = (cat, status, earned, max) => {
    if (status === 'na') {
      counts.na += 1;
      return;
    }
    counts[status] += 1;
    categories[cat].earned += earned;
    categories[cat].max += max;
  };

  // Documentation (25 pts)
  if (!readmeExists) {
    record('documentation', 'fail', 0, 25);
  } else {
    record('documentation', 'pass', 6, 6);
    const headings = Array.from(readmeText.matchAll(/^#{1,6}\s+(.+)$/gm)).map((m) => m[1]);
    const hText = headings.join('\n');
    const hasIntro =
      readmeText.replace(/\[!\[.*?\]\(.*?\)\]\(.*?\)|!\[.*?\]\(.*?\)|^#.*$/gm, '').trim().length >=
      30;
    const hasInstall =
      /\b(install|installation|setup|getting started|quick\s*start|prerequisites)\b/i.test(hText) ||
      /\b(npm|pnpm|yarn|pip|cargo|go)\s+(install|add|get)\b/i.test(readmeText);
    const hasUsage =
      /\b(usage|examples?|how to use|running|demo|api|commands?)\b/i.test(hText) ||
      (readmeText.includes('```') && headings.length >= 2);
    const hasFeatures = /\b(features?|highlights?|what it does|capabilities)\b/i.test(hText);
    const hasVisuals =
      /!\[.*?\]\((?!.*shields\.io)/i.test(readmeText) ||
      /<img\b/i.test(readmeText) ||
      /\b(demo|live preview|playground)\b/i.test(readmeText);

    record('documentation', hasIntro ? 'pass' : 'warn', hasIntro ? 4 : 1, 4);
    record('documentation', hasInstall ? 'pass' : 'fail', hasInstall ? 4 : 0, 4);
    record('documentation', hasUsage ? 'pass' : 'fail', hasUsage ? 4 : 0, 4);
    record('documentation', hasFeatures ? 'pass' : 'warn', hasFeatures ? 2 : 0, 2);
    record('documentation', hasVisuals ? 'pass' : 'warn', hasVisuals ? 2 : 1, 2);
    record(
      'documentation',
      headings.length >= 3 ? 'pass' : headings.length >= 2 ? 'warn' : 'fail',
      headings.length >= 3 ? 3 : headings.length >= 2 ? 2 : 0,
      3,
    );
  }

  // Structure (20 pts)
  const hasGitignore = rootFiles.has('.gitignore');
  const hasChangelog = hasFile((p) =>
    /^(changelog|changes|history|release_notes)(\.[a-z0-9]+)?$/.test(p),
  );
  const hasSecurity = hasFile((p) =>
    /^(security|docs\/security|\.github\/security)(\.[a-z0-9]+)?$/.test(p),
  );

  if (isDocsOnly && !hasGitignore) record('structure', 'na', 0, 0);
  else record('structure', hasGitignore ? 'pass' : 'fail', hasGitignore ? 6 : 0, 6);

  if (blobs.length > 0) {
    const stdMetaRe =
      /^(\.github|\.gitignore|\.gitattributes|\.editorconfig|\.prettierrc.*|\.eslintrc.*|readme(\.[a-z0-9]+)?|license(\.[a-z0-9]+)?|licence(\.[a-z0-9]+)?|copying(\.[a-z0-9]+)?|contributing(\.[a-z0-9]+)?|code_of_conduct(\.[a-z0-9]+)?|security(\.[a-z0-9]+)?|changelog(\.[a-z0-9]+)?|changes(\.[a-z0-9]+)?|history(\.[a-z0-9]+)?|release_notes(\.[a-z0-9]+)?)$/i;
    const projectRootCount = Array.from(topLevel).filter((e) => !stdMetaRe.test(e)).length;
    const cleanRoot = projectRootCount <= 18;
    record(
      'structure',
      cleanRoot ? 'pass' : 'warn',
      cleanRoot ? 6 : projectRootCount <= 28 ? 4 : 2,
      6,
    );
  } else {
    record('structure', 'na', 0, 0);
  }

  if (!hasChangelog && isSmall) record('structure', 'na', 0, 0);
  else record('structure', hasChangelog ? 'pass' : 'warn', hasChangelog ? 4 : 1, 4);

  if (!hasSecurity && (isSmall || isDocsOnly)) record('structure', 'na', 0, 0);
  else record('structure', hasSecurity ? 'pass' : 'warn', hasSecurity ? 4 : 1, 4);

  // Licensing (15 pts)
  const hasLicenseFile = hasFile((p) => /^(license|licence|copying)(\.[a-z0-9]+)?$/.test(p));
  const spdx =
    repo.license && repo.license.spdx_id && repo.license.spdx_id !== 'NOASSERTION'
      ? repo.license.spdx_id
      : null;
  record('licensing', hasLicenseFile ? 'pass' : 'fail', hasLicenseFile ? 6 : 0, 6);
  if (spdx) record('licensing', 'pass', 9, 9);
  else if (hasLicenseFile) record('licensing', 'warn', 4, 9);
  else record('licensing', 'fail', 0, 9);

  // Metadata (15 pts)
  const desc = (repo.description || '').trim();
  const topics = Array.isArray(repo.topics) ? repo.topics : [];
  record(
    'metadata',
    desc.length >= 20 ? 'pass' : desc.length > 0 ? 'warn' : 'fail',
    desc.length >= 20 ? 6 : desc.length > 0 ? 3 : 0,
    6,
  );
  record(
    'metadata',
    topics.length >= 3 ? 'pass' : 'warn',
    topics.length >= 3 ? 4 : topics.length > 0 ? 2 : 0,
    4,
  );
  record('metadata', repo.homepage ? 'pass' : 'warn', repo.homepage ? 2 : 1, 2);
  if (repo.archived) {
    record('metadata', 'na', 0, 0);
  } else {
    const days = (Date.now() - new Date(repo.pushed_at).getTime()) / 86400000;
    record('metadata', days <= 180 ? 'pass' : 'warn', days <= 180 ? 3 : days <= 540 ? 2 : 1, 3);
  }

  // Contribution (15 pts)
  const hasContrib = hasFile((p) =>
    /^(contributing|docs\/contributing|\.github\/contributing)(\.[a-z0-9]+)?$/.test(p),
  );
  const hasCoc = hasFile((p) =>
    /^(code_of_conduct|docs\/code_of_conduct|\.github\/code_of_conduct)(\.[a-z0-9]+)?$/.test(p),
  );
  const hasIssueTmpl = hasFile(
    (p) =>
      p.startsWith('.github/issue_template/') ||
      p === '.github/issue_template.md' ||
      p === 'issue_template.md',
  );
  const hasPrTmpl = hasFile(
    (p) =>
      p === '.github/pull_request_template.md' ||
      p === 'pull_request_template.md' ||
      p.startsWith('.github/pull_request_template/'),
  );

  record('contribution', hasContrib ? 'pass' : isSmall ? 'warn' : 'fail', hasContrib ? 5 : 0, 5);
  if (!hasCoc && isSmall) record('contribution', 'na', 0, 0);
  else record('contribution', hasCoc ? 'pass' : 'warn', hasCoc ? 3 : 1, 3);
  if (!repo.has_issues) record('contribution', 'na', 0, 0);
  else
    record(
      'contribution',
      hasIssueTmpl ? 'pass' : isSmall ? 'warn' : 'fail',
      hasIssueTmpl ? 4 : isSmall ? 1 : 0,
      4,
    );
  record('contribution', hasPrTmpl ? 'pass' : 'warn', hasPrTmpl ? 3 : isSmall ? 1 : 0, 3);

  // Link syntax safety (3 pts — external links checked in full web app)
  if (!readmeExists) {
    record('links', 'na', 0, 0);
  } else {
    const hasUnsafe = /\[[^\]]*\]\(\s*(?:javascript|data|vbscript):/i.test(readmeText);
    record('links', hasUnsafe ? 'fail' : 'pass', hasUnsafe ? 0 : 3, 3);
  }

  let totalEarned = 0;
  let totalMax = 0;
  const breakdown = Object.entries(categories).map(([id, cat]) => {
    totalEarned += cat.earned;
    totalMax += cat.max;
    return {
      id,
      label: cat.label,
      score: cat.max > 0 ? Math.round((cat.earned / cat.max) * 100) : null,
      earned: cat.earned,
      max: cat.max,
    };
  });

  const score = totalMax > 0 ? Math.round((totalEarned / totalMax) * 100) : 0;
  return {
    owner: repo.owner.login,
    repo: repo.name,
    fullName: repo.full_name,
    score,
    grade: scoreToGrade(score),
    license: spdx || (hasLicenseFile ? 'Ambiguous' : 'Missing'),
    language: repo.language || null,
    stars: repo.stargazers_count || 0,
    archived: Boolean(repo.archived),
    counts,
    categories: breakdown,
    analyzedAt: new Date().toISOString(),
  };
}

async function getCached(key) {
  const result = await chrome.storage.local.get(key);
  const entry = result[key];
  if (!entry || entry.expiresAt <= Date.now()) return null;
  return entry.data;
}

async function setCached(key, data) {
  await chrome.storage.local.set({
    [key]: { data, expiresAt: Date.now() + CACHE_TTL_MS },
  });
  const all = await chrome.storage.local.get(null);
  const cacheKeys = Object.keys(all).filter((k) => k.startsWith(CACHE_PREFIX));
  if (cacheKeys.length > MAX_CACHE_ITEMS) {
    const sorted = cacheKeys.sort((a, b) => (all[a]?.expiresAt || 0) - (all[b]?.expiresAt || 0));
    const toRemove = sorted.slice(0, cacheKeys.length - MAX_CACHE_ITEMS);
    await chrome.storage.local.remove(toRemove);
  }
}

async function analyzeRepo(rawInput, forceRefresh = false) {
  const parsed = parseRepoInput(rawInput);
  if (!parsed) {
    return { ok: false, error: 'Not a valid public GitHub repository URL.' };
  }

  const cacheKey = `${CACHE_PREFIX}${parsed.fullName.toLowerCase()}`;
  if (!forceRefresh) {
    const cached = await getCached(cacheKey);
    if (cached) return { ok: true, data: cached, fromCache: true };
  }

  try {
    const repoResp = await fetchJson(
      `${API_BASE}/repos/${encodeURIComponent(parsed.owner)}/${encodeURIComponent(parsed.repo)}`,
    );
    if (repoResp.res.status === 429 || (repoResp.res.status === 403 && repoResp.remaining === 0)) {
      return { ok: false, error: 'GitHub API rate limit reached (60/hr). Try again later.' };
    }
    if (repoResp.res.status === 404) {
      return { ok: false, error: 'Repository not found or private.' };
    }
    if (!repoResp.res.ok) {
      return { ok: false, error: `GitHub API error (HTTP ${repoResp.res.status}).` };
    }
    const repo = await repoResp.res.json();
    if (repo.private) {
      return { ok: false, error: 'RepoPilot analyzes public repositories only.' };
    }

    const [treeOut, readmeOut] = await Promise.allSettled([
      fetchJson(
        `${API_BASE}/repos/${encodeURIComponent(repo.owner.login)}/${encodeURIComponent(repo.name)}/git/trees/${encodeURIComponent(repo.default_branch)}?recursive=1`,
      ),
      fetchJson(
        `${API_BASE}/repos/${encodeURIComponent(repo.owner.login)}/${encodeURIComponent(repo.name)}/readme`,
      ),
    ]);

    let treeEntries = [];
    if (treeOut.status === 'fulfilled' && treeOut.value.res.ok) {
      const treeJson = await treeOut.value.res.json();
      if (Array.isArray(treeJson.tree)) treeEntries = treeJson.tree;
    }

    let readmeExists = false;
    let readmeText = '';
    if (readmeOut.status === 'fulfilled' && readmeOut.value.res.ok) {
      const readmeJson = await readmeOut.value.res.json();
      readmeExists = true;
      readmeText =
        readmeJson.encoding === 'base64'
          ? decodeBase64Utf8(readmeJson.content || '')
          : String(readmeJson.content || '');
    }

    const data = evaluateHealth(repo, treeEntries, readmeExists, readmeText);
    await setCached(cacheKey, data);
    return { ok: true, data, fromCache: false };
  } catch {
    return { ok: false, error: 'Network error or timeout reaching GitHub API.' };
  }
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  (async () => {
    if (!message || typeof message !== 'object') {
      sendResponse({ ok: false, error: 'Invalid request.' });
      return;
    }
    if (message.type === 'ANALYZE_REPO') {
      const result = await analyzeRepo(message.repo, Boolean(message.forceRefresh));
      sendResponse(result);
      return;
    }
    sendResponse({ ok: false, error: 'Unknown message type.' });
  })();
  return true;
});
