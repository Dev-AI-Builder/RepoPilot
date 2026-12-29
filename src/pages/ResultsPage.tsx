import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowUpRight,
  Copy,
  Check,
  Download,
  FileCode2,
  FileJson,
  FileText,
  GitFork,
  ListChecks,
  Printer,
  RefreshCw,
  Star,
  AlertCircle,
  Clock,
  GitBranch,
  Scale,
  FolderTree,
} from 'lucide-react';
import { useAppContext } from '../hooks/useAppContext';
import { ProgressRing } from '../components/ui/ProgressRing';
import { Badge } from '../components/ui/Badge';
import { TemplateModal } from '../components/ui/TemplateModal';
import {
  exportReportJson,
  exportReportMarkdown,
  exportReportPrintableHtml,
  triggerFileDownload,
} from '../features/export/exporters';
import { buildTemplates } from '../features/recommendations/templates';
import { formatCompactNumber, formatDurationAge, formatRelativeAge } from '../utils/format';
import type { TemplateItem } from '../types/analysis';

export function ResultsPage() {
  const { owner = '', repo = '' } = useParams();
  const { getReportForRepo } = useAppContext();
  const [activeTemplate, setActiveTemplate] = useState<TemplateItem | null>(null);
  const [copiedShare, setCopiedShare] = useState(false);

  const decodedOwner = decodeURIComponent(owner);
  const decodedRepo = decodeURIComponent(repo);
  const report = getReportForRepo(decodedOwner, decodedRepo);

  const templates = useMemo(
    () => buildTemplates(report?.repo ?? decodedRepo, report?.owner ?? decodedOwner),
    [report, decodedOwner, decodedRepo],
  );

  if (!report) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center sm:px-6">
        <h1 className="text-2xl font-bold" style={{ color: 'var(--text-primary)' }}>
          Report not loaded yet
        </h1>
        <p className="mt-2 text-sm" style={{ color: 'var(--text-secondary)' }}>
          RepoPilot keeps reports in memory for privacy. Run the analysis for{' '}
          <code className="font-mono">
            {decodedOwner}/{decodedRepo}
          </code>{' '}
          to view results.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Link
            to={`/analyze/${encodeURIComponent(decodedOwner)}/${encodeURIComponent(decodedRepo)}`}
            className="rounded-lg px-5 py-2.5 text-sm font-semibold"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
          >
            Analyze now
          </Link>
          <Link
            to="/"
            className="rounded-lg border px-5 py-2.5 text-sm font-medium"
            style={{ borderColor: 'var(--border-strong)', color: 'var(--text-secondary)' }}
          >
            Home
          </Link>
        </div>
      </div>
    );
  }

  const baseFile = `repopilot-${report.owner}-${report.repo}`.replace(/[^A-Za-z0-9._-]/g, '-');

  const handleShare = async () => {
    const shareUrl = `${window.location.origin}${window.location.pathname}#/analyze/${encodeURIComponent(report.owner)}/${encodeURIComponent(report.repo)}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedShare(true);
      window.setTimeout(() => setCopiedShare(false), 2000);
    } catch {
      // ignore
    }
  };

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
      {report.isExample ? (
        <div
          className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm"
          style={{ borderColor: 'var(--accent)', backgroundColor: 'var(--accent-soft)' }}
        >
          <span style={{ color: 'var(--text-primary)' }}>
            You are viewing a <strong>static example report</strong>. No live GitHub API calls were
            made.
          </span>
          <Link to="/" className="font-semibold underline" style={{ color: 'var(--accent)' }}>
            Analyze a real repository
          </Link>
        </div>
      ) : null}

      {/* Warnings Banner */}
      {report.warnings.length > 0 ? (
        <div
          role="alert"
          className="mb-6 rounded-xl border p-4"
          style={{ borderColor: 'var(--status-warn)', backgroundColor: 'var(--status-warn-bg)' }}
        >
          <div
            className="flex items-center gap-2 text-sm font-semibold"
            style={{ color: 'var(--status-warn)' }}
          >
            <AlertTriangle className="h-4 w-4" aria-hidden="true" />
            Partial analysis notes
          </div>
          <ul
            className="mt-2 list-disc space-y-1 pl-5 text-xs sm:text-sm"
            style={{ color: 'var(--text-primary)' }}
          >
            {report.warnings.map((warning) => (
              <li key={warning}>{warning}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {/* Repository Header & Score */}
      <section className="rp-card rounded-2xl p-6 sm:p-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="accent">{report.structure.archetypeLabel}</Badge>
              {report.metadata.archived ? <Badge variant="warn">Archived</Badge> : null}
              {report.metadata.fork ? <Badge variant="neutral">Fork</Badge> : null}
              <Badge variant={report.overall.confidence === 'high' ? 'pass' : 'inconclusive'}>
                Confidence: {report.overall.confidence}
              </Badge>
            </div>

            <h1
              className="mt-3 break-words text-2xl font-extrabold tracking-tight sm:text-3xl"
              style={{ color: 'var(--text-primary)' }}
            >
              {report.metadata.full_name}
            </h1>
            <p
              className="mt-2 max-w-2xl text-sm leading-relaxed sm:text-base"
              style={{ color: 'var(--text-secondary)' }}
            >
              {report.metadata.description ?? 'No repository description provided.'}
            </p>

            {/* Quick metadata stats */}
            <dl
              className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-xs sm:text-sm"
              style={{ color: 'var(--text-secondary)' }}
            >
              <div className="flex items-center gap-1.5">
                <Star
                  className="h-4 w-4"
                  style={{ color: 'var(--status-warn)' }}
                  aria-hidden="true"
                />
                <dt className="sr-only">Stars</dt>
                <dd>{formatCompactNumber(report.metadata.stargazers_count)} stars</dd>
              </div>
              <div className="flex items-center gap-1.5">
                <GitFork className="h-4 w-4" aria-hidden="true" />
                <dt className="sr-only">Forks</dt>
                <dd>{formatCompactNumber(report.metadata.forks_count)} forks</dd>
              </div>
              <div className="flex items-center gap-1.5">
                <AlertCircle className="h-4 w-4" aria-hidden="true" />
                <dt className="sr-only">Open issues</dt>
                <dd>{formatCompactNumber(report.metadata.open_issues_count)} open issues</dd>
              </div>
              <div className="flex items-center gap-1.5">
                <GitBranch className="h-4 w-4" aria-hidden="true" />
                <dt className="sr-only">Default branch</dt>
                <dd className="font-mono">{report.metadata.default_branch}</dd>
              </div>
              <div className="flex items-center gap-1.5">
                <Scale className="h-4 w-4" aria-hidden="true" />
                <dt className="sr-only">License</dt>
                <dd>{report.license.spdxId ?? report.license.name ?? 'No license'}</dd>
              </div>
              <div className="flex items-center gap-1.5">
                <Clock className="h-4 w-4" aria-hidden="true" />
                <dt className="sr-only">Age & update</dt>
                <dd>
                  Age {formatDurationAge(report.metadata.created_at)} · Pushed{' '}
                  {formatRelativeAge(report.metadata.pushed_at)}
                </dd>
              </div>
              <div className="flex items-center gap-1.5">
                <FolderTree className="h-4 w-4" aria-hidden="true" />
                <dt className="sr-only">Files</dt>
                <dd>
                  {report.structure.totalFiles} files
                  {report.structure.truncated ? ' (truncated)' : ''}
                </dd>
              </div>
            </dl>

            {report.metadata.topics.length > 0 ? (
              <div className="mt-4 flex flex-wrap gap-1.5">
                {report.metadata.topics.slice(0, 12).map((topic) => (
                  <span
                    key={topic}
                    className="rounded-md px-2 py-0.5 font-mono text-xs"
                    style={{
                      backgroundColor: 'var(--bg-elevated)',
                      color: 'var(--text-secondary)',
                    }}
                  >
                    #{topic}
                  </span>
                ))}
              </div>
            ) : null}

            {/* Actions */}
            <div className="no-print mt-6 flex flex-wrap gap-2">
              <Link
                to={`/results/${encodeURIComponent(report.owner)}/${encodeURIComponent(report.repo)}/checks`}
                className="inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-semibold transition hover:opacity-90"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
              >
                <ListChecks className="h-4 w-4" aria-hidden="true" />
                View detailed checks
              </Link>
              <a
                href={report.repoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-sm font-medium transition hover:opacity-80"
                style={{ borderColor: 'var(--border-strong)', color: 'var(--text-secondary)' }}
              >
                Open on GitHub
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </a>
              {!report.isExample ? (
                <Link
                  to={`/analyze/${encodeURIComponent(report.owner)}/${encodeURIComponent(report.repo)}`}
                  className="inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-sm font-medium transition hover:opacity-80"
                  style={{ borderColor: 'var(--border-strong)', color: 'var(--text-secondary)' }}
                >
                  <RefreshCw className="h-4 w-4" aria-hidden="true" />
                  Re-run
                </Link>
              ) : null}
            </div>
          </div>

          {/* Score Ring */}
          <div
            className="flex flex-col items-center rounded-2xl border p-5 sm:min-w-[230px]"
            style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-elevated)' }}
          >
            <ProgressRing
              value={report.overall.score}
              label={`${report.overall.score}`}
              sublabel={`Grade ${report.overall.grade}`}
              size={156}
              thickness={13}
            />
            <p className="mt-3 text-center text-xs" style={{ color: 'var(--text-secondary)' }}>
              {report.overall.earnedPoints} / {report.overall.applicableMax} applicable pts
            </p>
            <div className="mt-3 grid w-full grid-cols-2 gap-1.5 text-center text-xs">
              <Badge variant="pass" className="justify-center">
                {report.overall.counts.pass} pass
              </Badge>
              <Badge variant="warn" className="justify-center">
                {report.overall.counts.warn} warn
              </Badge>
              <Badge variant="fail" className="justify-center">
                {report.overall.counts.fail} fail
              </Badge>
              <Badge variant="inconclusive" className="justify-center">
                {report.overall.counts.inconclusive} inc.
              </Badge>
            </div>
          </div>
        </div>

        {/* Disclaimer */}
        <p
          className="mt-6 rounded-lg border px-3.5 py-2.5 text-xs"
          style={{
            borderColor: 'var(--border-subtle)',
            backgroundColor: 'var(--bg-elevated)',
            color: 'var(--text-muted)',
          }}
        >
          <strong>Scope note:</strong> RepoPilot evaluates documentation, structure, licensing
          signals, metadata, contribution readiness, and links. It does not audit source code
          security or software quality. Inconclusive and N/A checks are excluded from score
          penalties.
        </p>
      </section>

      {/* Export Bar */}
      <section
        className="no-print mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3"
        style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}
      >
        <div
          className="flex items-center gap-2 text-sm font-medium"
          style={{ color: 'var(--text-secondary)' }}
        >
          <Download className="h-4 w-4" style={{ color: 'var(--accent)' }} aria-hidden="true" />
          Export report (generated locally)
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() =>
              triggerFileDownload(
                exportReportMarkdown(report),
                `${baseFile}.md`,
                'text/markdown;charset=utf-8',
              )
            }
            className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition hover:opacity-80"
            style={{ borderColor: 'var(--border-strong)', color: 'var(--text-primary)' }}
          >
            <FileText className="h-3.5 w-3.5" aria-hidden="true" />
            Markdown
          </button>
          <button
            type="button"
            onClick={() =>
              triggerFileDownload(
                exportReportJson(report),
                `${baseFile}.json`,
                'application/json;charset=utf-8',
              )
            }
            className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition hover:opacity-80"
            style={{ borderColor: 'var(--border-strong)', color: 'var(--text-primary)' }}
          >
            <FileJson className="h-3.5 w-3.5" aria-hidden="true" />
            JSON
          </button>
          <button
            type="button"
            onClick={() =>
              triggerFileDownload(
                exportReportPrintableHtml(report),
                `${baseFile}.html`,
                'text/html;charset=utf-8',
              )
            }
            className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition hover:opacity-80"
            style={{ borderColor: 'var(--border-strong)', color: 'var(--text-primary)' }}
          >
            <FileCode2 className="h-3.5 w-3.5" aria-hidden="true" />
            Printable HTML
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition hover:opacity-80"
            style={{ borderColor: 'var(--border-strong)', color: 'var(--text-primary)' }}
          >
            <Printer className="h-3.5 w-3.5" aria-hidden="true" />
            Print
          </button>
          {!report.isExample ? (
            <button
              type="button"
              onClick={handleShare}
              className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition hover:opacity-80"
              style={{ borderColor: 'var(--border-strong)', color: 'var(--accent)' }}
            >
              {copiedShare ? (
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              {copiedShare ? 'Link copied' : 'Copy share link'}
            </button>
          ) : null}
        </div>
      </section>

      {/* Category Scores */}
      <section className="mt-8">
        <h2 className="text-xl font-bold" style={{ color: 'var(--text-primary)' }}>
          Category Breakdown
        </h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {report.categories.map((cat) => (
            <article key={cat.id} className="rp-card rounded-xl p-5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                    {cat.label}
                  </h3>
                  <p className="mt-0.5 text-xs" style={{ color: 'var(--text-muted)' }}>
                    Weight: {cat.weight} pts
                  </p>
                </div>
                <span
                  className="font-mono text-lg font-bold"
                  style={{ color: 'var(--text-primary)' }}
                >
                  {cat.normalizedScore === null ? 'N/A' : `${cat.normalizedScore}%`}
                </span>
              </div>
              <progress
                className="rp-bar mt-3"
                value={cat.normalizedScore ?? 0}
                max={100}
                aria-label={`${cat.label} normalized score`}
                style={
                  {
                    '--bar-color':
                      cat.normalizedScore === null
                        ? 'var(--status-muted)'
                        : cat.normalizedScore >= 80
                          ? 'var(--status-pass)'
                          : cat.normalizedScore >= 55
                            ? 'var(--accent)'
                            : 'var(--status-warn)',
                  } as React.CSSProperties
                }
              />
              <p
                className="mt-2.5 text-xs leading-relaxed"
                style={{ color: 'var(--text-secondary)' }}
              >
                {cat.description}
              </p>
              <div
                className="mt-3 flex flex-wrap gap-1.5 text-[11px]"
                style={{ color: 'var(--text-muted)' }}
              >
                <span>
                  {cat.earnedPoints}/{cat.applicableMax} pts
                </span>
                <span>·</span>
                <span>{cat.counts.pass} pass</span>
                {cat.counts.warn > 0 ? <span>· {cat.counts.warn} warn</span> : null}
                {cat.counts.fail > 0 ? <span>· {cat.counts.fail} fail</span> : null}
                {cat.counts.inconclusive > 0 ? <span>· {cat.counts.inconclusive} inc.</span> : null}
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Engineering Signals (Informational) */}
      <section className="mt-8">
        <div className="rp-card rounded-2xl p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold" style={{ color: 'var(--text-primary)' }}>
                Engineering Signals
              </h2>
              <p className="mt-0.5 text-xs" style={{ color: 'var(--text-muted)' }}>
                Informational extras detected in the file tree — not counted toward the 100-point
                rubric.
              </p>
            </div>
            <Badge variant="neutral">Informational</Badge>
          </div>
          <div className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
            {[
              { label: 'CI Workflow', path: report.structure.detectedFiles.ciWorkflow },
              { label: 'Test Suite', path: report.structure.detectedFiles.testsDir },
              { label: 'Dep. Updates', path: report.structure.detectedFiles.dependencyBot },
              { label: 'EditorConfig', path: report.structure.detectedFiles.editorConfig },
              { label: 'Funding File', path: report.structure.detectedFiles.funding },
            ].map((sig) => (
              <div
                key={sig.label}
                className="rounded-xl border px-3.5 py-2.5 text-xs"
                style={{
                  borderColor: 'var(--border-subtle)',
                  backgroundColor: 'var(--bg-elevated)',
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold" style={{ color: 'var(--text-primary)' }}>
                    {sig.label}
                  </span>
                  <Badge variant={sig.path ? 'pass' : 'neutral'}>
                    {sig.path ? 'Found' : 'None'}
                  </Badge>
                </div>
                {sig.path ? (
                  <div
                    className="mt-1 truncate font-mono text-[11px]"
                    style={{ color: 'var(--text-muted)' }}
                    title={sig.path}
                  >
                    {sig.path}
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Recommendations */}
      <section className="mt-10">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-bold" style={{ color: 'var(--text-primary)' }}>
            Improvement Recommendations ({report.recommendations.length})
          </h2>
          <Link
            to={`/results/${encodeURIComponent(report.owner)}/${encodeURIComponent(report.repo)}/checks`}
            className="text-sm font-medium hover:underline"
            style={{ color: 'var(--accent)' }}
          >
            Inspect all {report.checks.length} checks →
          </Link>
        </div>

        {report.recommendations.length === 0 ? (
          <div
            className="rp-card mt-4 rounded-xl p-6 text-sm"
            style={{ color: 'var(--status-pass)' }}
          >
            No actionable issues found in applicable checks. Great repository hygiene!
          </div>
        ) : (
          <div className="mt-4 space-y-3">
            {report.recommendations.map((rec) => {
              const tmpl = rec.templateId ? templates[rec.templateId] : undefined;
              return (
                <article key={rec.id} className="rp-card rounded-xl p-5">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant={rec.priority}>{rec.priority} priority</Badge>
                        <Badge variant="neutral">{rec.category}</Badge>
                      </div>
                      <h3
                        className="mt-2 text-base font-semibold"
                        style={{ color: 'var(--text-primary)' }}
                      >
                        {rec.title}
                      </h3>
                      <p
                        className="mt-1 text-sm font-medium"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        {rec.problem}
                      </p>
                      <dl className="mt-3 space-y-1.5 text-sm">
                        <div>
                          <dt
                            className="inline font-semibold"
                            style={{ color: 'var(--text-primary)' }}
                          >
                            Why it matters:{' '}
                          </dt>
                          <dd className="inline" style={{ color: 'var(--text-secondary)' }}>
                            {rec.whyItMatters}
                          </dd>
                        </div>
                        <div>
                          <dt
                            className="inline font-semibold"
                            style={{ color: 'var(--text-primary)' }}
                          >
                            Suggested fix:{' '}
                          </dt>
                          <dd className="inline" style={{ color: 'var(--text-secondary)' }}>
                            {rec.solution}
                          </dd>
                        </div>
                      </dl>
                    </div>

                    <div className="no-print flex flex-wrap gap-2 sm:shrink-0">
                      {tmpl ? (
                        <button
                          type="button"
                          onClick={() => setActiveTemplate(tmpl)}
                          className="rounded-lg px-3 py-1.5 text-xs font-semibold transition hover:opacity-90"
                          style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
                          title={`Preview ${tmpl.filename}`}
                        >
                          View template
                        </button>
                      ) : null}
                      {rec.docUrl ? (
                        <a
                          href={rec.docUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-medium transition hover:opacity-80"
                          style={{
                            borderColor: 'var(--border-strong)',
                            color: 'var(--text-secondary)',
                          }}
                        >
                          Docs
                          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </a>
                      ) : null}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* API Footer note */}
      <p className="mt-8 text-xs" style={{ color: 'var(--text-muted)' }}>
        API calls used for this report: {report.apiCallsUsed}
        {report.rateLimit
          ? ` · GitHub quota remaining: ${report.rateLimit.remaining}/${report.rateLimit.limit}`
          : ''}
      </p>

      <TemplateModal template={activeTemplate} onClose={() => setActiveTemplate(null)} />
    </div>
  );
}
