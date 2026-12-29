// RepoPilot Chrome Extension — Popup Script (MV3 async/await, zero innerHTML)

const form = document.getElementById('repo-form');
const input = document.getElementById('repo-input');
const statusEl = document.getElementById('status');
const errorEl = document.getElementById('error');
const resultEl = document.getElementById('result');
const repoNameEl = document.getElementById('repo-name');
const repoSubEl = document.getElementById('repo-sub');
const scorePillEl = document.getElementById('score-pill');
const scoreNumEl = document.getElementById('score-num');
const scoreGradeEl = document.getElementById('score-grade');
const countsEl = document.getElementById('counts');
const categoriesEl = document.getElementById('categories');
const refreshBtn = document.getElementById('refresh-btn');
const fullReportLink = document.getElementById('full-report-link');

let activeRepo = '';

function scoreColor(score) {
  if (score >= 80) return '#4ade80';
  if (score >= 60) return '#38bdf8';
  if (score >= 40) return '#fbbf24';
  return '#f87171';
}

function showStatus(msg) {
  statusEl.textContent = msg;
  statusEl.hidden = false;
  errorEl.hidden = true;
  resultEl.hidden = true;
}

function showError(msg) {
  errorEl.textContent = msg;
  errorEl.hidden = false;
  statusEl.hidden = true;
  resultEl.hidden = true;
}

function renderResult(data, fromCache) {
  activeRepo = data.fullName;
  input.value = data.fullName;
  repoNameEl.textContent = data.fullName;
  repoSubEl.textContent = `${data.license} · ${data.language || 'Unknown'}${fromCache ? ' · cached' : ''}`;

  const color = scoreColor(data.score);
  scoreNumEl.textContent = String(data.score);
  scoreNumEl.style.color = color;
  scoreGradeEl.textContent = `GRADE ${data.grade}`;
  scorePillEl.style.borderColor = color;

  while (countsEl.firstChild) countsEl.removeChild(countsEl.firstChild);
  [
    ['pass', `${data.counts.pass} pass`],
    ['warn', `${data.counts.warn} warn`],
    ['fail', `${data.counts.fail} fail`],
  ].forEach(([kind, text]) => {
    const pill = document.createElement('span');
    pill.className = `pill pill-${kind}`;
    pill.textContent = text;
    countsEl.appendChild(pill);
  });

  while (categoriesEl.firstChild) categoriesEl.removeChild(categoriesEl.firstChild);
  for (const cat of data.categories) {
    const row = document.createElement('div');
    row.className = 'cat-row';

    const head = document.createElement('div');
    head.className = 'cat-head';
    const label = document.createElement('span');
    label.textContent = cat.label;
    const val = document.createElement('strong');
    val.textContent = cat.score === null ? 'N/A' : `${cat.score}%`;
    head.appendChild(label);
    head.appendChild(val);

    const track = document.createElement('div');
    track.className = 'bar-track';
    const fill = document.createElement('div');
    fill.className = 'bar-fill';
    fill.style.width = `${cat.score === null ? 0 : cat.score}%`;
    fill.style.background = cat.score === null ? '#475569' : scoreColor(cat.score);
    track.appendChild(fill);

    row.appendChild(head);
    row.appendChild(track);
    categoriesEl.appendChild(row);
  }

  fullReportLink.href = `https://dev-ai-builder.github.io/RepoPilot/#/analyze/${encodeURIComponent(data.owner)}/${encodeURIComponent(data.repo)}`;

  statusEl.hidden = true;
  errorEl.hidden = true;
  resultEl.hidden = false;
}

async function runCheck(repoInput, forceRefresh = false) {
  const target = (repoInput || '').trim();
  if (!target) {
    showError('Enter a public GitHub repository URL or owner/repo.');
    return;
  }

  showStatus(`Analyzing ${target}...`);
  try {
    const res = await chrome.runtime.sendMessage({
      type: 'ANALYZE_REPO',
      repo: target,
      forceRefresh,
    });
    if (res && res.ok) {
      renderResult(res.data, Boolean(res.fromCache));
    } else {
      showError(res?.error || 'Analysis failed.');
    }
  } catch {
    showError('Could not communicate with the extension background service.');
  }
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  await runCheck(input.value, false);
});

refreshBtn.addEventListener('click', async () => {
  if (activeRepo) await runCheck(activeRepo, true);
});

(async () => {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (
      tab &&
      typeof tab.url === 'string' &&
      /^https:\/\/(www\.)?github\.com\/[^/]+\/[^/]+/i.test(tab.url)
    ) {
      const parsed = new URL(tab.url);
      const segs = parsed.pathname.split('/').filter(Boolean);
      if (segs.length >= 2) {
        const slug = `${segs[0]}/${segs[1]}`;
        input.value = slug;
        await runCheck(slug, false);
        return;
      }
    }
    showStatus('Open any public GitHub repo to see its live grade, or enter one above.');
  } catch {
    showStatus('Enter a public GitHub repository above to check its health grade.');
  }
})();
