import type { CSSProperties } from 'react';

interface ProgressRingProps {
  value: number;
  label: string;
  sublabel?: string;
  size?: number;
  thickness?: number;
  ariaLabel?: string;
}

function getScoreColor(score: number): string {
  if (score >= 80) return 'var(--status-pass)';
  if (score >= 60) return 'var(--accent)';
  if (score >= 40) return 'var(--status-warn)';
  return 'var(--status-fail)';
}

export function ProgressRing({
  value,
  label,
  sublabel,
  size = 152,
  thickness = 12,
  ariaLabel,
}: ProgressRingProps) {
  const clamped = Math.max(0, Math.min(100, Math.round(value)));
  const ringStyle = {
    '--size': `${size}px`,
    '--thickness': `${thickness}px`,
    '--value': clamped,
    '--fill-color': getScoreColor(clamped),
  } as CSSProperties;

  return (
    <div className="progress-ring-wrapper" style={{ width: size, height: size }}>
      <progress
        value={clamped}
        max={100}
        className="progress-ring"
        style={ringStyle}
        aria-label={ariaLabel ?? `Repository health score ${clamped} out of 100`}
        aria-valuetext={`${clamped} out of 100${sublabel ? `, ${sublabel}` : ''}`}
      />
      <div className="progress-ring-content" aria-hidden="true">
        <span
          className="text-4xl font-extrabold tracking-tight"
          style={{ color: 'var(--text-primary)' }}
        >
          {label}
        </span>
        {sublabel ? (
          <span
            className="mt-0.5 text-xs font-semibold tracking-wider uppercase"
            style={{ color: 'var(--text-secondary)' }}
          >
            {sublabel}
          </span>
        ) : null}
      </div>
    </div>
  );
}
