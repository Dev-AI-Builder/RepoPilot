import { Link } from 'react-router-dom';
import { Logo } from '../ui/Logo';

export function Footer() {
  return (
    <footer
      className="no-print mt-auto border-t py-8"
      style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}
    >
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="flex items-center gap-3">
          <Logo size={24} />
          <div className="text-sm">
            <span className="font-semibold" style={{ color: 'var(--text-primary)' }}>
              RepoPilot
            </span>{' '}
            <span style={{ color: 'var(--text-muted)' }}>· Make Every Repository Better.</span>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              Open source (MIT) · Free forever · Client-side &amp; read-only
            </p>
          </div>
        </div>

        <div
          className="flex flex-wrap items-center gap-4 text-sm"
          style={{ color: 'var(--text-secondary)' }}
        >
          <Link to="/docs" className="hover:underline">
            Scoring Docs
          </Link>
          <Link to="/about" className="hover:underline">
            About
          </Link>
          <Link to="/privacy" className="hover:underline">
            Privacy
          </Link>
          <a
            href="https://github.com/Dev-AI-Builder/RepoPilot"
            target="_blank"
            rel="noopener noreferrer"
            className="hover:underline"
          >
            GitHub
          </a>
        </div>
      </div>
    </footer>
  );
}
