import type { CheckStatus, Priority } from '../../types/analysis';

type BadgeVariant = CheckStatus | Priority | 'accent' | 'neutral';

const VARIANT_STYLES: Record<BadgeVariant, { bg: string; color: string }> = {
  pass: { bg: 'var(--status-pass-bg)', color: 'var(--status-pass)' },
  warn: { bg: 'var(--status-warn-bg)', color: 'var(--status-warn)' },
  fail: { bg: 'var(--status-fail-bg)', color: 'var(--status-fail)' },
  inconclusive: { bg: 'var(--status-info-bg)', color: 'var(--status-info)' },
  not_applicable: { bg: 'var(--status-muted-bg)', color: 'var(--status-muted)' },
  high: { bg: 'var(--status-fail-bg)', color: 'var(--status-fail)' },
  medium: { bg: 'var(--status-warn-bg)', color: 'var(--status-warn)' },
  low: { bg: 'var(--status-muted-bg)', color: 'var(--status-muted)' },
  accent: { bg: 'var(--accent-soft)', color: 'var(--accent)' },
  neutral: { bg: 'var(--bg-elevated)', color: 'var(--text-secondary)' },
};

export function Badge({
  variant = 'neutral',
  children,
  className = '',
}: {
  variant?: BadgeVariant;
  children: React.ReactNode;
  className?: string;
}) {
  const style = VARIANT_STYLES[variant];
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold tracking-wide whitespace-nowrap ${className}`}
      style={{ backgroundColor: style.bg, color: style.color }}
    >
      {children}
    </span>
  );
}
