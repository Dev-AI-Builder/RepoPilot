import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowUpRight, ExternalLink } from 'lucide-react';
import { useAppContext } from '../hooks/useAppContext';
import { Badge } from '../components/ui/Badge';
import { StatusIcon } from '../components/report/StatusIcon';
import { statusLabel } from '../components/report/statusLabel';
import { isSafeHttpUrl } from '../utils/url';
import type { CategoryId, CheckStatus } from '../types/analysis';

const STATUS_FILTERS: Array<{ value: 'all' | CheckStatus; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'fail', label: 'Failed' },
  { value: 'warn', label: 'Warnings' },
  { value: 'inconclusive', label: 'Inconclusive' },
  { value: 'pass', label: 'Passed' },
  { value: 'not_applicable', label: 'N/A' },
];

export function ChecksPage() {
  const { owner = '', repo = '' } = useParams();
  const { getReportForRepo } = useAppContext();
  const [statusFilter, setStatusFilter] = useState<'all' | CheckStatus>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | CategoryId>('all');

  const decodedOwner = decodeURIComponent(owner);
  const decodedRepo = decodeURIComponent(repo);
  const report = getReportForRepo(decodedOwner, decodedRepo);

  const filteredChecks = useMemo(() => {
    if (!report) return [];
    return report.checks.filter((check) => {
      if (statusFilter !== 'all' && check.status !== statusFilter) return false;
      if (categoryFilter !== 'all' && check.category !== categoryFilter) return false;
      return true;
    });
  }, [report, statusFilter, categoryFilter]);

  if (!report) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center sm:px-6">
        <h1 className="text-2xl font-bold" style={{ color: 'var(--text-primary)' }}>
          Report not loaded
        </h1>
        <p className="mt-2 text-sm" style={{ color: 'var(--text-secondary)' }}>
          Analyze{' '}
          <code className="font-mono">
            {decodedOwner}/{decodedRepo}
          </code>{' '}
          first to inspect every check.
        </p>
        <Link
          to={`/analyze/${encodeURIComponent(decodedOwner)}/${encodeURIComponent(decodedRepo)}`}
          className="mt-6 inline-block rounded-lg px-5 py-2.5 text-sm font-semibold"
          style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
        >
          Analyze repository
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
      <Link
        to={`/results/${encodeURIComponent(report.owner)}/${encodeURIComponent(report.repo)}`}
        className="inline-flex items-center gap-1.5 text-sm font-medium hover:underline"
        style={{ color: 'var(--accent)' }}
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Back to dashboard
      </Link>

      <h1
        className="mt-3 text-2xl font-extrabold tracking-tight sm:text-3xl"
        style={{ color: 'var(--text-primary)' }}
      >
        Detailed Checks: {report.metadata.full_name}
      </h1>
      <p className="mt-1 text-sm" style={{ color: 'var(--text-secondary)' }}>
        Every rule, weight, earned score, and deduction explanation is shown transparently below.
      </p>

      {/* Filters */}
      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter checks by status">
          {STATUS_FILTERS.map((f) => {
            const active = statusFilter === f.value;
            return (
              <button
                key={f.value}
                type="button"
                aria-pressed={active}
                onClick={() => setStatusFilter(f.value)}
                className="rounded-lg border px-3 py-1.5 text-xs font-semibold transition"
                style={{
                  borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                  backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg-surface)',
                  color: active ? 'var(--accent)' : 'var(--text-secondary)',
                }}
              >
                {f.label}
              </button>
            );
          })}
        </div>

        <label
          className="flex items-center gap-2 text-xs font-medium"
          style={{ color: 'var(--text-secondary)' }}
        >
          Category:
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as 'all' | CategoryId)}
            className="rounded-lg border px-2.5 py-1.5 text-xs"
            style={{
              borderColor: 'var(--border-strong)',
              backgroundColor: 'var(--bg-surface)',
              color: 'var(--text-primary)',
            }}
          >
            <option value="all">All categories</option>
            {report.categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* Checks List */}
      <div className="mt-5 space-y-3">
        {filteredChecks.length === 0 ? (
          <div
            className="rp-card rounded-xl p-6 text-center text-sm"
            style={{ color: 'var(--text-muted)' }}
          >
            No checks match the selected filters.
          </div>
        ) : (
          filteredChecks.map((check) => {
            const excluded = check.status === 'not_applicable' || check.status === 'inconclusive';
            return (
              <article key={check.id} className="rp-card rounded-xl p-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex items-start gap-3">
                    <StatusIcon status={check.status} className="mt-0.5 h-5 w-5 shrink-0" />
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h2
                          className="text-base font-semibold"
                          style={{ color: 'var(--text-primary)' }}
                        >
                          {check.title}
                        </h2>
                        <Badge variant={check.status}>{statusLabel(check.status)}</Badge>
                        <Badge variant="neutral">{check.category}</Badge>
                      </div>
                      <p className="mt-1 text-sm" style={{ color: 'var(--text-primary)' }}>
                        {check.summary}
                      </p>
                      <p
                        className="mt-1 text-xs leading-relaxed"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        {check.reason}
                      </p>
                      {check.evidence ? (
                        <p
                          className="mt-2 inline-block rounded px-2 py-1 font-mono text-xs"
                          style={{
                            backgroundColor: 'var(--bg-elevated)',
                            color: 'var(--text-secondary)',
                          }}
                        >
                          {check.evidence}
                        </p>
                      ) : null}
                      {check.docUrl && isSafeHttpUrl(check.docUrl) ? (
                        <div className="mt-2">
                          <a
                            href={check.docUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-medium hover:underline"
                            style={{ color: 'var(--accent)' }}
                          >
                            Reference documentation
                            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </a>
                        </div>
                      ) : null}
                    </div>
                  </div>

                  <div
                    className="shrink-0 font-mono text-sm font-bold sm:text-right"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    {excluded ? (
                      <span style={{ color: 'var(--text-muted)' }}>Excluded</span>
                    ) : (
                      <span>
                        {check.earnedPoints} / {check.maxPoints} pts
                      </span>
                    )}
                  </div>
                </div>
              </article>
            );
          })
        )}
      </div>

      {/* Extracted Links Table */}
      <section className="mt-10">
        <h2 className="text-xl font-bold" style={{ color: 'var(--text-primary)' }}>
          Extracted Documentation Links ({report.links.total})
        </h2>
        <p className="mt-1 text-xs sm:text-sm" style={{ color: 'var(--text-secondary)' }}>
          Checked {report.links.checkedExternal} external URL(s)
          {report.links.skippedExternal > 0
            ? ` (${report.links.skippedExternal} skipped due to cap)`
            : ''}
          . Browser CORS restrictions mean blocked external links are marked inconclusive instead of
          failed.
        </p>

        {report.links.links.length === 0 ? (
          <div
            className="rp-card mt-4 rounded-xl p-5 text-sm"
            style={{ color: 'var(--text-muted)' }}
          >
            No links were extracted from the README.
          </div>
        ) : (
          <div className="rp-card mt-4 overflow-x-auto rounded-xl">
            <table className="w-full min-w-[640px] border-collapse text-left text-xs sm:text-sm">
              <thead
                style={{ backgroundColor: 'var(--bg-elevated)', color: 'var(--text-secondary)' }}
              >
                <tr>
                  <th className="px-4 py-3 font-semibold">Link Target</th>
                  <th className="px-4 py-3 font-semibold">Type</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Line</th>
                  <th className="px-4 py-3 font-semibold">Result</th>
                </tr>
              </thead>
              <tbody>
                {report.links.links.map((link, idx) => (
                  <tr
                    key={`${link.sourceFile}-${link.line}-${link.raw}-${idx}`}
                    className="border-t"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    <td className="max-w-xs px-4 py-3">
                      <div
                        className="truncate font-mono text-xs"
                        style={{ color: 'var(--text-primary)' }}
                      >
                        {link.kind === 'external' && isSafeHttpUrl(link.raw) ? (
                          <a
                            href={link.raw}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 hover:underline"
                            style={{ color: 'var(--accent)' }}
                          >
                            {link.raw}
                            <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                          </a>
                        ) : (
                          link.raw
                        )}
                      </div>
                      <div className="truncate text-[11px]" style={{ color: 'var(--text-muted)' }}>
                        {link.text}
                      </div>
                    </td>
                    <td className="px-4 py-3 capitalize" style={{ color: 'var(--text-secondary)' }}>
                      {link.kind}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={link.status}>{statusLabel(link.status)}</Badge>
                    </td>
                    <td
                      className="px-4 py-3 font-mono text-xs"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      {link.line || '—'}
                    </td>
                    <td className="px-4 py-3 text-xs" style={{ color: 'var(--text-secondary)' }}>
                      {link.detail}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
