import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, Loader2, RefreshCw, XCircle } from 'lucide-react';
import { INITIAL_PROGRESS_STEPS, runRepositoryAnalysis } from '../features/orchestrator';
import { useAppContext } from '../hooks/useAppContext';
import type { AnalysisProgressStep } from '../types/analysis';
import type { GitHubServiceError } from '../types/github';
import { toUserErrorMessage } from '../services/github/errors';
import { RepoInputForm } from '../components/report/RepoInputForm';
import { formatResetCountdown } from '../utils/format';

export function AnalyzePage() {
  const { owner = '', repo = '' } = useParams();
  const navigate = useNavigate();
  const { setReport } = useAppContext();
  const [steps, setSteps] = useState<AnalysisProgressStep[]>(INITIAL_PROGRESS_STEPS);
  const [error, setError] = useState<GitHubServiceError | null>(null);
  const [attempt, setAttempt] = useState(0);
  const abortRef = useRef<AbortController | null>(null);

  const decodedOwner = decodeURIComponent(owner);
  const decodedRepo = decodeURIComponent(repo);
  const targetSlug = `${decodedOwner}/${decodedRepo}`;

  useEffect(() => {
    const controller = new AbortController();
    abortRef.current = controller;
    setError(null);
    setSteps(INITIAL_PROGRESS_STEPS.map((s) => ({ ...s })));

    runRepositoryAnalysis({
      input: `https://github.com/${decodedOwner}/${decodedRepo}`,
      signal: controller.signal,
      skipCache: attempt > 0,
      onProgress: (nextSteps) => {
        if (!controller.signal.aborted) setSteps(nextSteps);
      },
    })
      .then((report) => {
        if (controller.signal.aborted) return;
        setReport(report);
        navigate(
          `/results/${encodeURIComponent(report.owner)}/${encodeURIComponent(report.repo)}`,
          {
            replace: true,
          },
        );
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        setError(toUserErrorMessage(err));
      });

    return () => {
      controller.abort();
    };
  }, [decodedOwner, decodedRepo, attempt, navigate, setReport]);

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-12 sm:px-6">
      <div className="rp-card rounded-2xl p-6 sm:p-8">
        <h1 className="text-2xl font-bold tracking-tight" style={{ color: 'var(--text-primary)' }}>
          {error ? 'Analysis stopped' : 'Analyzing repository'}
        </h1>
        <p className="mt-1 font-mono text-sm" style={{ color: 'var(--accent)' }}>
          {targetSlug}
        </p>

        <ol className="mt-6 space-y-3" aria-live="polite">
          {steps.map((step) => (
            <li
              key={step.id}
              className="flex items-start justify-between gap-3 rounded-xl border px-4 py-3 text-sm"
              style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-elevated)' }}
            >
              <div className="flex items-center gap-3">
                {step.status === 'running' ? (
                  <Loader2
                    className="h-4 w-4 animate-spin shrink-0"
                    style={{ color: 'var(--accent)' }}
                    aria-hidden="true"
                  />
                ) : step.status === 'done' ? (
                  <CheckCircle2
                    className="h-4 w-4 shrink-0"
                    style={{ color: 'var(--status-pass)' }}
                    aria-hidden="true"
                  />
                ) : step.status === 'warning' ? (
                  <AlertTriangle
                    className="h-4 w-4 shrink-0"
                    style={{ color: 'var(--status-warn)' }}
                    aria-hidden="true"
                  />
                ) : step.status === 'error' ? (
                  <XCircle
                    className="h-4 w-4 shrink-0"
                    style={{ color: 'var(--status-fail)' }}
                    aria-hidden="true"
                  />
                ) : (
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: 'var(--border-strong)' }}
                    aria-hidden="true"
                  />
                )}
                <span className="font-medium" style={{ color: 'var(--text-primary)' }}>
                  {step.label}
                </span>
              </div>
              {step.detail ? (
                <span className="text-right text-xs" style={{ color: 'var(--text-muted)' }}>
                  {step.detail}
                </span>
              ) : null}
            </li>
          ))}
        </ol>

        {!error ? (
          <div className="mt-6 flex justify-end">
            <button
              type="button"
              onClick={() => {
                abortRef.current?.abort();
                navigate('/');
              }}
              className="rounded-lg border px-4 py-2 text-sm font-medium transition hover:opacity-80"
              style={{ borderColor: 'var(--border-strong)', color: 'var(--text-secondary)' }}
            >
              Cancel
            </button>
          </div>
        ) : (
          <div
            role="alert"
            className="mt-6 rounded-xl border p-4"
            style={{ borderColor: 'var(--status-fail)', backgroundColor: 'var(--status-fail-bg)' }}
          >
            <h2 className="text-sm font-bold" style={{ color: 'var(--status-fail)' }}>
              {error.kind.replace(/_/g, ' ')}
            </h2>
            <p className="mt-1 text-sm" style={{ color: 'var(--text-primary)' }}>
              {error.message}
            </p>
            {error.rateLimit?.remaining === 0 ? (
              <p className="mt-2 text-xs" style={{ color: 'var(--text-secondary)' }}>
                Estimated reset in {formatResetCountdown(error.rateLimit.resetAt)}. Need more quota?{' '}
                <Link to="/privacy" className="underline" style={{ color: 'var(--accent)' }}>
                  Add an optional session-only token
                </Link>
                .
              </p>
            ) : null}
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setAttempt((n) => n + 1)}
                className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-semibold"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                Retry
              </button>
              <Link
                to="/"
                className="rounded-lg border px-3.5 py-2 text-sm font-medium"
                style={{ borderColor: 'var(--border-strong)', color: 'var(--text-secondary)' }}
              >
                Back to home
              </Link>
            </div>
          </div>
        )}
      </div>

      {error ? (
        <div className="mt-6">
          <p className="mb-2 text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
            Try another public repository:
          </p>
          <RepoInputForm compact />
        </div>
      ) : null}
    </div>
  );
}
