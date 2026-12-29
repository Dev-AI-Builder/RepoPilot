import { useId, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Search } from 'lucide-react';
import { parseGitHubRepoInput } from '../../utils/url';

interface RepoInputFormProps {
  initialValue?: string;
  compact?: boolean;
  onValidSubmit?: (owner: string, repo: string) => void;
}

export function RepoInputForm({
  initialValue = '',
  compact = false,
  onValidSubmit,
}: RepoInputFormProps) {
  const [value, setValue] = useState(initialValue);
  const [error, setError] = useState<string | null>(null);
  const inputId = useId();
  const errorId = useId();
  const navigate = useNavigate();

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const parsed = parseGitHubRepoInput(value);
    if (!parsed) {
      setError(
        'Enter a valid public GitHub URL (e.g. https://github.com/owner/repo or owner/repo).',
      );
      return;
    }
    setError(null);
    if (onValidSubmit) {
      onValidSubmit(parsed.owner, parsed.repo);
    } else {
      navigate(`/analyze/${encodeURIComponent(parsed.owner)}/${encodeURIComponent(parsed.repo)}`);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="w-full">
      <label htmlFor={inputId} className="sr-only">
        Public GitHub repository URL
      </label>
      <div
        className={`flex flex-col gap-2 rounded-2xl border p-2 sm:flex-row sm:items-center ${compact ? '' : 'shadow-lg'}`}
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: error ? 'var(--status-fail)' : 'var(--border-strong)',
        }}
      >
        <div className="relative flex flex-1 items-center">
          <Search
            className="pointer-events-none absolute left-3 h-4 w-4"
            style={{ color: 'var(--text-muted)' }}
            aria-hidden="true"
          />
          <input
            id={inputId}
            type="text"
            inputMode="url"
            autoComplete="off"
            spellCheck={false}
            value={value}
            onChange={(e) => {
              setValue(e.target.value);
              if (error) setError(null);
            }}
            placeholder="https://github.com/owner/repo"
            aria-invalid={Boolean(error)}
            aria-describedby={error ? errorId : undefined}
            className="w-full rounded-xl bg-transparent py-3 pr-3 pl-10 text-sm outline-none sm:text-base"
            style={{ color: 'var(--text-primary)' }}
          />
        </div>
        <button
          type="submit"
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold transition hover:opacity-90 active:scale-[0.99] sm:text-base"
          style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
        >
          Analyze
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
      {error ? (
        <p
          id={errorId}
          role="alert"
          className="mt-2 text-left text-sm font-medium"
          style={{ color: 'var(--status-fail)' }}
        >
          {error}
        </p>
      ) : null}
    </form>
  );
}
