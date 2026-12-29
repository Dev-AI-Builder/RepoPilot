// RepoPilot Chrome Extension — Content Script for github.com
// Injects a lightweight, Shadow-DOM-isolated live health grade pill into repository headers.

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

const BADGE_ATTR = 'data-repopilot-badge';
let lastUrl = '';

function getCurrentRepo() {
  const segments = window.location.pathname.split('/').filter(Boolean);
  if (segments.length < 2) return null;
  const [owner, repo] = segments;
  if (!owner || !repo) return null;
  if (RESERVED_OWNERS.has(owner.toLowerCase())) return null;
  if (!/^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$/.test(owner)) return null;
  if (!/^[A-Za-z0-9._-]{1,100}$/.test(repo)) return null;
  return `${owner}/${repo}`;
}

function gradeColor(score) {
  if (score >= 80) return { bg: '#052e16', border: '#16a34a', text: '#4ade80' };
  if (score >= 60) return { bg: '#082f49', border: '#0284c7', text: '#38bdf8' };
  if (score >= 40) return { bg: '#451a03', border: '#d97706', text: '#fbbf24' };
  return { bg: '#450a0a', border: '#dc2626', text: '#f87171' };
}

function findHeaderAnchor() {
  return (
    document.querySelector(
      '[data-testid="repository-container-header"] #repository-details-container ul',
    ) ||
    document.querySelector('#repository-details-container ul.pagehead-actions') ||
    document.querySelector('#repo-title-component')
  );
}

function renderBadge(repoFullName, state) {
  requestAnimationFrame(() => {
    const anchor = findHeaderAnchor();
    if (!anchor) return;

    let host = document.querySelector(`[${BADGE_ATTR}]`);
    if (host && host.getAttribute(BADGE_ATTR) !== repoFullName) {
      host.remove();
      host = null;
    }

    if (!host) {
      host = document.createElement(anchor.tagName === 'UL' ? 'li' : 'span');
      host.setAttribute(BADGE_ATTR, repoFullName);
      host.style.display = 'inline-flex';
      host.style.alignItems = 'center';
      host.style.marginLeft = '8px';
      host.style.verticalAlign = 'middle';
      host.attachShadow({ mode: 'open' });
      anchor.appendChild(host);
    }

    const shadow = host.shadowRoot;
    if (!shadow) return;
    while (shadow.firstChild) shadow.removeChild(shadow.firstChild);

    const style = document.createElement('style');
    const link = document.createElement('a');
    link.href = `https://dev-ai-builder.github.io/RepoPilot/#/analyze/${repoFullName
      .split('/')
      .map(encodeURIComponent)
      .join('/')}`;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';

    let palette = { bg: '#0f172a', border: '#334155', text: '#cbd5e1' };
    let label = 'RepoPilot: ...';

    if (state.status === 'ok') {
      palette = gradeColor(state.data.score);
      label = `RepoPilot ${state.data.score} · ${state.data.grade}`;
      link.title = `Open full RepoPilot health report for ${repoFullName}`;
    } else if (state.status === 'error') {
      palette = { bg: '#1e293b', border: '#475569', text: '#94a3b8' };
      label = 'RepoPilot: N/A';
      link.title = state.error || 'Could not analyze repository';
    } else {
      link.title = 'Loading live RepoPilot health grade...';
    }

    style.textContent = `
      a {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        height: 26px;
        padding: 0 9px;
        border-radius: 6px;
        border: 1px solid ${palette.border};
        background: ${palette.bg};
        color: ${palette.text};
        font-family: ui-sans-serif, system-ui, -apple-system, sans-serif;
        font-size: 12px;
        font-weight: 600;
        line-height: 1;
        text-decoration: none;
        white-space: nowrap;
        transition: opacity 0.15s ease;
      }
      a:hover { opacity: 0.88; }
      .dot {
        width: 6px;
        height: 6px;
        border-radius: 999px;
        background: ${palette.text};
      }
    `;

    const dot = document.createElement('span');
    dot.className = 'dot';
    dot.setAttribute('aria-hidden', 'true');
    const text = document.createElement('span');
    text.textContent = label;

    link.appendChild(dot);
    link.appendChild(text);
    shadow.appendChild(style);
    shadow.appendChild(link);
  });
}

async function checkAndInject() {
  const repoFullName = getCurrentRepo();
  const currentUrl = `${window.location.origin}${window.location.pathname}`;

  if (!repoFullName) {
    const existing = document.querySelector(`[${BADGE_ATTR}]`);
    if (existing) existing.remove();
    lastUrl = currentUrl;
    return;
  }

  const existing = document.querySelector(`[${BADGE_ATTR}]`);
  if (currentUrl === lastUrl && existing && existing.getAttribute(BADGE_ATTR) === repoFullName) {
    return;
  }
  lastUrl = currentUrl;

  renderBadge(repoFullName, { status: 'loading' });

  try {
    const response = await chrome.runtime.sendMessage({
      type: 'ANALYZE_REPO',
      repo: repoFullName,
    });
    if (getCurrentRepo() !== repoFullName) return;
    if (response && response.ok) {
      renderBadge(repoFullName, { status: 'ok', data: response.data });
    } else {
      renderBadge(repoFullName, { status: 'error', error: response?.error });
    }
  } catch {
    // Extension context invalidated or background unavailable
  }
}

checkAndInject();
document.addEventListener('turbo:load', checkAndInject);
document.addEventListener('pjax:end', checkAndInject);
window.addEventListener('popstate', checkAndInject);
