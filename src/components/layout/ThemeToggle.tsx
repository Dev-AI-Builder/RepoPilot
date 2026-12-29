import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../../hooks/useTheme';

export function ThemeToggle() {
  const { resolved, toggleTheme } = useTheme();
  const nextLabel = resolved === 'dark' ? 'Switch to light theme' : 'Switch to dark theme';

  return (
    <button
      type="button"
      onClick={toggleTheme}
      className="inline-flex h-9 w-9 items-center justify-center rounded-lg border transition hover:opacity-85"
      style={{
        borderColor: 'var(--border-subtle)',
        backgroundColor: 'var(--bg-surface)',
        color: 'var(--text-secondary)',
      }}
      aria-label={nextLabel}
      title={nextLabel}
    >
      <span className="theme-icon-light">
        <Sun className="h-4 w-4" aria-hidden="true" />
      </span>
      <span className="theme-icon-dark">
        <Moon className="h-4 w-4" aria-hidden="true" />
      </span>
    </button>
  );
}
