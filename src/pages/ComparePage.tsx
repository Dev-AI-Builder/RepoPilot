import { useCallback, useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, Check, Copy, GitCompareArrows, Loader2, Trophy } from 'lucide-react';
import { runRepositoryAnalysis } from '../features/orchestrator';
import { parseGitHubRepoInput } from '../utils/url';
import { toUserErrorMessage } from '../services/github/errors';
import { formatCompactNumber, formatRelativeAge } from '../utils/format';
import { ProgressRing } from '../components/ui/ProgressRing';
import { Badge } from '../components/ui/Badge';
import type { AnalysisReport } from '../types/analysis';

interface CompareSlotState {
  loading: boolean;
  report: AnalysisReport | null;
  error: string | null;
}

const INITIAL_SLOT: CompareSlotState = { loading: false, report: null, error: null };

export function ComparePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [inputA, setInputA] = useState(() => searchParams.get('a') ?? '');
  const [inputB, setInputB] = useState(() => searchParams.get('b') ?? '');
  const [formError, setFormError] = useState<string | null>(null);
  const [slotA, setSlotA] = useState<CompareSlotState>(INITIAL_SLOT);
  const [slotB, setSlotB] = useState<CompareSlotState>(INITIAL_SLOT);
  const [copiedLink, setCopiedLink] = useState(false);
  const autoRanRef = useRef(false);
  const idA = useId();
  const idB = useId();

  const executeCompare = useCallback(
    async (rawA: string, rawB: string, updateUrl: boolean) => {
      const parsedA = parseGitHubRepoInput(rawA);
      const parsedB = parseGitHubRepoInput(rawB);

      if (!parsedA || !parsedB) {
        setFormError('Enter two valid public GitHub repository URLs (or owner/repo shorthand).');
        return;
      }

      if (parsedA.fullName.toLowerCase() === parsedB.fullName.toLowerCase()) {
        setFormError('Enter two different repositories to compare.');
        return;
      }

      if (updateUrl) {
        setSearchParams({ a: parsedA.fullName, b: parsedB.fullName }, { replace: true });
      }

      setFormError(null);
      setCopiedLink(false);
      setSlotA({ loading: true, report: null, error: null });
      setSlotB({ loading: true, report: null, error: null });

      const runSlot = async (
        repoUrl: string,
        setter: (state: CompareSlotState) => void,
      ): Promise<void> => {
        try {
          const report = await runRepositoryAnalysis({
            input: repoUrl,
            checkExternalLinks: false,
          });
          setter({ loading: false, report, error: null });
        } catch (err) {
          const userErr = toUserErrorMessage(err);
          setter({ loading: false, report: null, error: userErr.message });
        }
      };

      await Promise.all([
        runSlot(parsedA.canonicalUrl, setSlotA),
        runSlot(parsedB.canonicalUrl, setSlotB),
      ]);
    },
    [setSearchParams],
  );

  // Auto-run once when opened via a shared #/compare?a=...&b=... link
  useEffect(() => {
    if (autoRanRef.current) return;
    const paramA = searchParams.get('a');
    const paramB = searchParams.get('b');
    if (paramA && paramB) {
      autoRanRef.current = true;
      void executeCompare(paramA, paramB, false);
    }
  }, [searchParams, executeCompare]);

  const handleCompare = async (event: FormEvent) => {
    event.preventDefault();
    await executeCompare(inputA, inputB, true);
  };

  const handleCopyShareLink = async () => {
    if (!slotA.report || !slotB.report) return;
    const shareUrl = `${window.location.origin}${window.location.pathname}#/compare?a=${encodeURIComponent(slotA.report.metadata.full_name)}&b=${encodeURIComponent(slotB.report.metadata.full_name)}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  const loadSamplePair = () => {
    setInputA('vitejs/vite');
    setInputB('expressjs/express');
    setFormError(null);
  };

  const reportA = slotA.report;
  const reportB = slotB.report;
  const isComparing = slotA.loading || slotB.loading;

  const winner =
    reportA && reportB
      ? reportA.overall.score > reportB.overall.score
        ? reportA.metadata.full_name
        : reportB.overall.score > reportA.overall.score
          ? reportB.metadata.full_name
          : 'tie'
      : null;

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 sm:py-12">
      <div className="max-w-2xl">
        <Badge variant="accent">
          <GitCompareArrows className="h-3.5 w-3.5" aria-hidden="true" />
          Side-by-Side Comparison
        </Badge>
        <h1
          className="mt-3 text-3xl font-extrabold tracking-tight"
          style={{ color: 'var(--text-primary)' }}
        >
          Compare two repositories
        </h1>
        <p className="mt-2 text-sm sm:text-base" style={{ color: 'var(--text-secondary)' }}>
          Analyze two public GitHub repositories in parallel to compare documentation, structure,
          licensing, metadata, and contribution readiness. Shareable links encode only public repo
          names. External link probing is skipped in comparison mode for speed.
        </p>
      </div>

      <form onSubmit={handleCompare} noValidate className="rp-card mt-6 rounded-2xl p-5 sm:p-6">
        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <label
              htmlFor={idA}
              className="mb-1.5 block text-xs font-semibold tracking-wide uppercase"
              style={{ color: 'var(--text-secondary)' }}
            >
              Repository A
            </label>
            <input
              id={idA}
              type="text"
              inputMode="url"
              autoComplete="off"
              spellCheck={false}
              value={inputA}
              onChange={(e) => {
                setInputA(e.target.value);
                if (formError) setFormError(null);
              }}
              placeholder="e.g. vitejs/vite"
              className="w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none focus:ring-2"
              style={{
                borderColor: 'var(--border-strong)',
                backgroundColor: 'var(--bg-elevated)',
                color: 'var(--text-primary)',
              }}
            />
          </div>

          <div>
            <label
              htmlFor={idB}
              className="mb-1.5 block text-xs font-semibold tracking-wide uppercase"
              style={{ color: 'var(--text-secondary)' }}
            >
              Repository B
            </label>
            <input
              id={idB}
              type="text"
              inputMode="url"
              autoComplete="off"
              spellCheck={false}
              value={inputB}
              onChange={(e) => {
                setInputB(e.target.value);
                if (formError) setFormError(null);
              }}
              placeholder="e.g. expressjs/express"
              className="w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none focus:ring-2"
              style={{
                borderColor: 'var(--border-strong)',
                backgroundColor: 'var(--bg-elevated)',
                color: 'var(--text-primary)',
              }}
            />
          </div>
        </div>

        {formError ? (
          <p
            role="alert"
            className="mt-3 text-sm font-medium"
            style={{ color: 'var(--status-fail)' }}
          >
            {formError}
          </p>
        ) : null}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={loadSamplePair}
            className="text-xs font-medium underline hover:opacity-80"
            style={{ color: 'var(--text-muted)' }}
          >
            Fill example pair (vitejs/vite vs expressjs/express)
          </button>

          <button
            type="submit"
            disabled={isComparing}
            className="inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold transition hover:opacity-90 disabled:opacity-60"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
          >
            {isComparing ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <GitCompareArrows className="h-4 w-4" aria-hidden="true" />
            )}
            {isComparing ? 'Comparing...' : 'Compare repositories'}
          </button>
        </div>
      </form>

      {/* Loading / Error States */}
      {isComparing || slotA.error || slotB.error ? (
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          {[
            { label: 'Repository A', state: slotA },
            { label: 'Repository B', state: slotB },
          ].map(({ label, state }) => {
            if (!state.loading && !state.error) return null;
            return (
              <div
                key={label}
                className="rp-card rounded-xl p-4 text-sm"
                style={{
                  borderColor: state.error ? 'var(--status-fail)' : 'var(--border-subtle)',
                }}
              >
                <div className="font-semibold" style={{ color: 'var(--text-primary)' }}>
                  {label}
                </div>
                {state.loading ? (
                  <p
                    className="mt-1 flex items-center gap-2"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    <Loader2
                      className="h-4 w-4 animate-spin"
                      style={{ color: 'var(--accent)' }}
                      aria-hidden="true"
                    />
                    Fetching public metadata, tree, and README...
                  </p>
                ) : (
                  <p className="mt-1" style={{ color: 'var(--status-fail)' }}>
                    {state.error}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      ) : null}

      {/* Side-by-Side Results */}
      {reportA && reportB ? (
        <div className="mt-8 space-y-6">
          <div
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm"
            style={{ borderColor: 'var(--accent)', backgroundColor: 'var(--accent-soft)' }}
          >
            <div className="flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
              <Trophy className="h-4 w-4" style={{ color: 'var(--accent)' }} aria-hidden="true" />
              {winner === 'tie' ? (
                <span>
                  It is a tie at <strong>{reportA.overall.score}/100</strong>.
                </span>
              ) : (
                <span>
                  Higher health score: <strong className="font-mono">{winner}</strong> (
                  {Math.abs(reportA.overall.score - reportB.overall.score)} pt difference)
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={handleCopyShareLink}
              className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition hover:opacity-80"
              style={{
                borderColor: 'var(--border-strong)',
                backgroundColor: 'var(--bg-surface)',
                color: 'var(--accent)',
              }}
            >
              {copiedLink ? (
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              {copiedLink ? 'Link copied' : 'Copy share link'}
            </button>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {[reportA, reportB].map((report) => (
              <article key={report.id} className="rp-card rounded-2xl p-6">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <Badge variant="accent">{report.structure.archetypeLabel}</Badge>
                    <h2
                      className="mt-2 truncate font-mono text-lg font-bold"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      {report.metadata.full_name}
                    </h2>
                    <p
                      className="mt-1 line-clamp-2 text-xs leading-relaxed"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      {report.metadata.description ?? 'No description provided.'}
                    </p>
                  </div>
                  <ProgressRing
                    value={report.overall.score}
                    label={`${report.overall.score}`}
                    sublabel={report.overall.grade}
                    size={96}
                    thickness={9}
                    ariaLabel={`${report.metadata.full_name} score ${report.overall.score} out of 100`}
                  />
                </div>

                <dl
                  className="mt-5 grid grid-cols-2 gap-3 text-xs"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  <div>
                    <dt style={{ color: 'var(--text-muted)' }}>License</dt>
                    <dd className="font-semibold" style={{ color: 'var(--text-primary)' }}>
                      {report.license.spdxId ?? report.license.name ?? 'Missing'}
                    </dd>
                  </div>
                  <div>
                    <dt style={{ color: 'var(--text-muted)' }}>Stars / Forks</dt>
                    <dd className="font-semibold" style={{ color: 'var(--text-primary)' }}>
                      {formatCompactNumber(report.metadata.stargazers_count)} /{' '}
                      {formatCompactNumber(report.metadata.forks_count)}
                    </dd>
                  </div>
                  <div>
                    <dt style={{ color: 'var(--text-muted)' }}>Files</dt>
                    <dd className="font-semibold" style={{ color: 'var(--text-primary)' }}>
                      {report.structure.totalFiles}
                      {report.structure.truncated ? ' (truncated)' : ''}
                    </dd>
                  </div>
                  <div>
                    <dt style={{ color: 'var(--text-muted)' }}>Last push</dt>
                    <dd className="font-semibold" style={{ color: 'var(--text-primary)' }}>
                      {formatRelativeAge(report.metadata.pushed_at)}
                    </dd>
                  </div>
                </dl>

                <div className="mt-4 flex flex-wrap gap-1.5">
                  <Badge variant="pass">{report.overall.counts.pass} pass</Badge>
                  <Badge variant="warn">{report.overall.counts.warn} warn</Badge>
                  <Badge variant="fail">{report.overall.counts.fail} fail</Badge>
                </div>

                <Link
                  to={`/analyze/${encodeURIComponent(report.owner)}/${encodeURIComponent(report.repo)}`}
                  className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold hover:underline"
                  style={{ color: 'var(--accent)' }}
                >
                  Open full report (with link checks)
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </article>
            ))}
          </div>

          <section className="rp-card overflow-x-auto rounded-2xl">
            <table className="w-full min-w-[520px] border-collapse text-left text-sm">
              <thead
                style={{ backgroundColor: 'var(--bg-elevated)', color: 'var(--text-secondary)' }}
              >
                <tr>
                  <th className="px-5 py-3.5 font-semibold">Category / Signal</th>
                  <th className="px-5 py-3.5 font-mono font-semibold">
                    {reportA.metadata.full_name}
                  </th>
                  <th className="px-5 py-3.5 font-mono font-semibold">
                    {reportB.metadata.full_name}
                  </th>
                </tr>
              </thead>
              <tbody>
                {reportA.categories.map((catA) => {
                  const catB = reportB.categories.find((c) => c.id === catA.id);
                  const aVal = catA.normalizedScore;
                  const bVal = catB?.normalizedScore ?? null;
                  const aWins = aVal !== null && bVal !== null && aVal > bVal;
                  const bWins = aVal !== null && bVal !== null && bVal > aVal;
                  return (
                    <tr
                      key={catA.id}
                      className="border-t"
                      style={{ borderColor: 'var(--border-subtle)' }}
                    >
                      <td className="px-5 py-3">
                        <div className="font-semibold" style={{ color: 'var(--text-primary)' }}>
                          {catA.label}
                        </div>
                        <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
                          Weight: {catA.weight} pts
                        </div>
                      </td>
                      <td className="px-5 py-3 font-mono font-semibold">
                        <span
                          style={{
                            color: aWins ? 'var(--status-pass)' : 'var(--text-primary)',
                          }}
                        >
                          {aVal === null ? 'N/A' : `${aVal}%`}
                        </span>
                      </td>
                      <td className="px-5 py-3 font-mono font-semibold">
                        <span
                          style={{
                            color: bWins ? 'var(--status-pass)' : 'var(--text-primary)',
                          }}
                        >
                          {bVal === null ? 'N/A' : `${bVal}%`}
                        </span>
                      </td>
                    </tr>
                  );
                })}
                {[
                  { key: 'ciWorkflow', label: 'CI Workflow (info)' },
                  { key: 'testsDir', label: 'Test Suite (info)' },
                  { key: 'dependencyBot', label: 'Dependency Bot (info)' },
                ].map((sig) => (
                  <tr
                    key={sig.key}
                    className="border-t"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    <td
                      className="px-5 py-3 text-xs font-medium"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      {sig.label}
                    </td>
                    <td className="px-5 py-3">
                      <Badge
                        variant={reportA.structure.detectedFiles[sig.key] ? 'pass' : 'neutral'}
                      >
                        {reportA.structure.detectedFiles[sig.key] ? 'Found' : 'None'}
                      </Badge>
                    </td>
                    <td className="px-5 py-3">
                      <Badge
                        variant={reportB.structure.detectedFiles[sig.key] ? 'pass' : 'neutral'}
                      >
                        {reportB.structure.detectedFiles[sig.key] ? 'Found' : 'None'}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </div>
      ) : null}
    </div>
  );
}
