import { ShieldCheck, Trash2 } from 'lucide-react';
import { useAppContext } from '../hooks/useAppContext';
import { Badge } from '../components/ui/Badge';

export function PrivacyPage() {
  const { history, historyEnabled, setHistoryEnabled, clearHistory } = useAppContext();

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-12 sm:px-6">
      <Badge variant="pass">
        <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
        Privacy First
      </Badge>
      <h1
        className="mt-3 text-3xl font-extrabold tracking-tight"
        style={{ color: 'var(--text-primary)' }}
      >
        Privacy &amp; Data Handling
      </h1>
      <p className="mt-3 text-base leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
        RepoPilot has no backend server, no analytics trackers, no cookies, and no mandatory user
        accounts. Everything runs directly in your browser.
      </p>

      <div className="mt-8 space-y-5">
        <section className="rp-card rounded-2xl p-6">
          <h2 className="text-lg font-bold" style={{ color: 'var(--text-primary)' }}>
            What data is fetched?
          </h2>
          <ul
            className="mt-3 list-disc space-y-1.5 pl-5 text-sm"
            style={{ color: 'var(--text-secondary)' }}
          >
            <li>
              Public repository metadata from <code>api.github.com/repos/:owner/:repo</code>.
            </li>
            <li>
              Public file-tree paths from{' '}
              <code>api.github.com/repos/:owner/:repo/git/trees/:branch?recursive=1</code>.
            </li>
            <li>
              The repository README from <code>api.github.com/repos/:owner/:repo/readme</code>.
            </li>
            <li>
              Optionally, the root license file text only when GitHub returns{' '}
              <code>NOASSERTION</code>.
            </li>
            <li>
              Optional HEAD requests (max 25, 5s timeout) to public HTTP(S) links inside the README.
            </li>
          </ul>
          <p className="mt-3 text-xs" style={{ color: 'var(--text-muted)' }}>
            RepoPilot never downloads or executes repository source code, never accesses private
            repositories, and never sends repository data to any RepoPilot server.
          </p>
        </section>

        <section className="rp-card rounded-2xl p-6">
          <h2 className="text-lg font-bold" style={{ color: 'var(--text-primary)' }}>
            What is stored in your browser?
          </h2>
          <ul
            className="mt-3 list-disc space-y-1.5 pl-5 text-sm"
            style={{ color: 'var(--text-secondary)' }}
          >
            <li>
              <strong>Theme preference</strong> (<code>repopilot:color-scheme</code>): only if you
              manually override the system theme.
            </li>
            <li>
              <strong>Local history preference</strong> (<code>repopilot:history-enabled</code>) and
              optional <strong>recent history</strong> (<code>repopilot:history</code>): metadata
              only (owner, repo name, timestamp, score, grade, language, and category percentages —
              never README contents or source code).
            </li>
            <li>
              <strong>In-memory session cache:</strong> cleared when you refresh or close the tab.
            </li>
          </ul>

          <div
            className="mt-5 flex flex-wrap items-center justify-between gap-4 rounded-xl border p-4"
            style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-elevated)' }}
          >
            <div>
              <label
                className="flex items-center gap-2.5 text-sm font-semibold"
                style={{ color: 'var(--text-primary)' }}
              >
                <input
                  type="checkbox"
                  checked={historyEnabled}
                  onChange={(e) => setHistoryEnabled(e.target.checked)}
                  className="h-4 w-4 accent-sky-500"
                />
                Save local analysis history ({history.length} saved)
              </label>
              <p className="mt-1 text-xs" style={{ color: 'var(--text-muted)' }}>
                Disabling clears all saved history entries immediately.
              </p>
            </div>
            <button
              type="button"
              onClick={clearHistory}
              disabled={history.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-semibold transition disabled:opacity-40"
              style={{ borderColor: 'var(--border-strong)', color: 'var(--text-secondary)' }}
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Clear history
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
