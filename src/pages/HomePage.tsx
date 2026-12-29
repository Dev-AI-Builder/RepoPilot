import { Link, useNavigate } from 'react-router-dom';
import {
  BookOpen,
  Scale,
  FolderGit2,
  Link2,
  Gauge,
  FileDown,
  ShieldCheck,
  History,
  Trash2,
  ArrowUpRight,
  Sparkles,
} from 'lucide-react';
import { RepoInputForm } from '../components/report/RepoInputForm';
import { Badge } from '../components/ui/Badge';
import { ProgressRing } from '../components/ui/ProgressRing';
import { EXAMPLE_REPORT } from '../features/example/exampleReport';
import { useAppContext } from '../hooks/useAppContext';
import { formatRelativeAge } from '../utils/format';

const FEATURES = [
  {
    icon: BookOpen,
    title: 'README Analyzer',
    description:
      'Checks introduction, setup, usage examples, features, visuals, and heading hierarchy — never length alone.',
  },
  {
    icon: Scale,
    title: 'License Detector',
    description:
      'Detects SPDX licenses, flags ambiguous or missing LICENSE files, and never auto-assigns legal terms.',
  },
  {
    icon: FolderGit2,
    title: 'Structure Checker',
    description:
      'Adapts expectations by project archetype so small or student repos are not penalized for optional files.',
  },
  {
    icon: Link2,
    title: 'Honest Link Health',
    description:
      'Verifies internal paths and anchors against the repo tree. Marks CORS-blocked external URLs inconclusive.',
  },
  {
    icon: Gauge,
    title: 'Transparent Score',
    description:
      '100-point rubric with every weight, deduction, and N/A normalization rule visible in plain language.',
  },
  {
    icon: FileDown,
    title: 'Templates & Exports',
    description:
      'Copyable Markdown templates for missing docs plus Markdown, JSON, and escaped printable HTML exports.',
  },
];

const QUICK_EXAMPLES = ['vitejs/vite', 'facebook/react', 'expressjs/express'];

export function HomePage() {
  const { history, clearHistory } = useAppContext();
  const navigate = useNavigate();

  return (
    <div className="flex flex-col">
      {/* Hero */}
      <section
        className="hero-grid border-b py-16 sm:py-24"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        <div className="mx-auto max-w-4xl px-4 text-center sm:px-6">
          <div className="mb-5 flex justify-center">
            <Badge variant="accent" className="max-w-full whitespace-normal! text-center">
              <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Open Source · MIT · No Account or AI Key Needed</span>
            </Badge>
          </div>
          <h1
            className="text-4xl font-extrabold tracking-tight sm:text-5xl lg:text-6xl"
            style={{ color: 'var(--text-primary)' }}
          >
            Make Every Repository <span style={{ color: 'var(--accent)' }}>Better.</span>
          </h1>
          <p
            className="mx-auto mt-5 max-w-2xl text-base leading-relaxed sm:text-lg"
            style={{ color: 'var(--text-secondary)' }}
          >
            Paste any public GitHub repository URL to get a fast, transparent, read-only health
            report covering documentation, licensing, structure, contribution readiness, and link
            health.
          </p>

          <div className="mx-auto mt-8 max-w-2xl">
            <RepoInputForm />
            <div
              className="mt-4 flex flex-wrap items-center justify-center gap-2 text-xs"
              style={{ color: 'var(--text-muted)' }}
            >
              <span>Try an example:</span>
              {QUICK_EXAMPLES.map((slug) => (
                <button
                  key={slug}
                  type="button"
                  onClick={() => navigate(`/analyze/${slug}`)}
                  className="rounded-full border px-2.5 py-1 font-mono transition hover:opacity-80"
                  style={{
                    borderColor: 'var(--border-subtle)',
                    backgroundColor: 'var(--bg-surface)',
                    color: 'var(--text-secondary)',
                  }}
                >
                  {slug}
                </button>
              ))}
            </div>
          </div>

          <p
            className="mt-6 inline-flex items-center gap-1.5 text-xs"
            style={{ color: 'var(--text-muted)' }}
          >
            <ShieldCheck
              className="h-3.5 w-3.5"
              style={{ color: 'var(--status-pass)' }}
              aria-hidden="true"
            />
            100% client-side. Fetches public GitHub API metadata only (3–4 calls per analysis).
          </p>
        </div>
      </section>

      {/* Example Report Preview */}
      <section className="mx-auto w-full max-w-6xl px-4 py-14 sm:px-6">
        <div className="rp-card overflow-hidden rounded-2xl p-6 sm:p-8">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex-1">
              <Badge variant="neutral">Static Example Report</Badge>
              <h2 className="mt-3 text-2xl font-bold" style={{ color: 'var(--text-primary)' }}>
                {EXAMPLE_REPORT.metadata.full_name}
              </h2>
              <p
                className="mt-1.5 max-w-xl text-sm leading-relaxed"
                style={{ color: 'var(--text-secondary)' }}
              >
                {EXAMPLE_REPORT.metadata.description}
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <Badge variant="pass">{EXAMPLE_REPORT.overall.counts.pass} passed</Badge>
                <Badge variant="warn">{EXAMPLE_REPORT.overall.counts.warn} warnings</Badge>
                <Badge variant="fail">{EXAMPLE_REPORT.overall.counts.fail} failed</Badge>
                <Badge variant="inconclusive">
                  {EXAMPLE_REPORT.overall.counts.inconclusive} inconclusive
                </Badge>
              </div>
              <div className="mt-5 flex flex-wrap gap-3">
                <Link
                  to={`/results/${EXAMPLE_REPORT.owner}/${EXAMPLE_REPORT.repo}`}
                  className="inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-semibold transition hover:opacity-90"
                  style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
                >
                  Inspect example report
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link
                  to="/docs"
                  className="inline-flex items-center gap-1.5 rounded-lg border px-4 py-2 text-sm font-medium transition hover:opacity-80"
                  style={{ borderColor: 'var(--border-strong)', color: 'var(--text-secondary)' }}
                >
                  View scoring rubric
                </Link>
              </div>
            </div>

            <div className="flex flex-col items-center gap-6 sm:flex-row lg:gap-8">
              <ProgressRing
                value={EXAMPLE_REPORT.overall.score}
                label={`${EXAMPLE_REPORT.overall.score}`}
                sublabel={`Grade ${EXAMPLE_REPORT.overall.grade}`}
                size={140}
                thickness={11}
                ariaLabel={`Example report score ${EXAMPLE_REPORT.overall.score} out of 100`}
              />
              <div className="w-full min-w-[220px] space-y-2.5 sm:w-56">
                {EXAMPLE_REPORT.categories.map((cat) => (
                  <div key={cat.id} className="text-xs">
                    <div className="mb-1 flex justify-between">
                      <span className="font-medium" style={{ color: 'var(--text-secondary)' }}>
                        {cat.label}
                      </span>
                      <span
                        className="font-mono font-semibold"
                        style={{ color: 'var(--text-primary)' }}
                      >
                        {cat.normalizedScore === null ? 'N/A' : `${cat.normalizedScore}%`}
                      </span>
                    </div>
                    <progress
                      className="rp-bar"
                      value={cat.normalizedScore ?? 0}
                      max={100}
                      aria-label={`${cat.label} score`}
                      style={
                        {
                          '--bar-color':
                            cat.normalizedScore === null
                              ? 'var(--status-muted)'
                              : cat.normalizedScore >= 80
                                ? 'var(--status-pass)'
                                : 'var(--accent)',
                        } as React.CSSProperties
                      }
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Feature Grid */}
      <section className="mx-auto w-full max-w-6xl px-4 py-6 pb-16 sm:px-6">
        <div className="mb-8 max-w-2xl">
          <h2
            className="text-2xl font-bold tracking-tight sm:text-3xl"
            style={{ color: 'var(--text-primary)' }}
          >
            Everything a healthy repo needs, explained clearly
          </h2>
          <p className="mt-2 text-sm sm:text-base" style={{ color: 'var(--text-secondary)' }}>
            Built for beginners, students, open-source maintainers, and solo developers who want
            honest, actionable feedback.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(({ icon: Icon, title, description }) => (
            <article key={title} className="rp-card rounded-xl p-5">
              <div
                className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-lg"
                style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
              </div>
              <h3 className="text-base font-semibold" style={{ color: 'var(--text-primary)' }}>
                {title}
              </h3>
              <p
                className="mt-1.5 text-sm leading-relaxed"
                style={{ color: 'var(--text-secondary)' }}
              >
                {description}
              </p>
            </article>
          ))}
        </div>
      </section>

      {/* Optional Local History */}
      {history.length > 0 ? (
        <section className="mx-auto w-full max-w-6xl px-4 pb-16 sm:px-6">
          <div className="rp-card rounded-2xl p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <History
                  className="h-4 w-4"
                  style={{ color: 'var(--accent)' }}
                  aria-hidden="true"
                />
                <h2 className="text-base font-semibold" style={{ color: 'var(--text-primary)' }}>
                  Recent Analyses (stored locally in your browser)
                </h2>
              </div>
              <button
                type="button"
                onClick={clearHistory}
                className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition hover:opacity-80"
                style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                Clear history
              </button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {history.slice(0, 6).map((item) => (
                <Link
                  key={item.fullName}
                  to={`/analyze/${encodeURIComponent(item.owner)}/${encodeURIComponent(item.repo)}`}
                  className="flex items-center justify-between rounded-xl border p-3.5 transition hover:opacity-85"
                  style={{
                    borderColor: 'var(--border-subtle)',
                    backgroundColor: 'var(--bg-elevated)',
                  }}
                >
                  <div className="min-w-0">
                    <div
                      className="truncate font-mono text-sm font-semibold"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      {item.fullName}
                    </div>
                    <div className="mt-0.5 text-xs" style={{ color: 'var(--text-muted)' }}>
                      {item.language ?? 'Unknown language'} · {formatRelativeAge(item.analyzedAt)}
                    </div>
                  </div>
                  <Badge variant={item.score >= 80 ? 'pass' : item.score >= 60 ? 'accent' : 'warn'}>
                    {item.score} ({item.grade})
                  </Badge>
                </Link>
              ))}
            </div>
          </div>
        </section>
      ) : null}
    </div>
  );
}
