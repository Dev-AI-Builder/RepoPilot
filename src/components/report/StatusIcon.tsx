import { CheckCircle2, AlertTriangle, XCircle, HelpCircle, MinusCircle } from 'lucide-react';
import type { CheckStatus } from '../../types/analysis';

export function StatusIcon({
  status,
  className = 'h-4 w-4',
}: {
  status: CheckStatus;
  className?: string;
}) {
  switch (status) {
    case 'pass':
      return (
        <CheckCircle2
          className={className}
          style={{ color: 'var(--status-pass)' }}
          aria-hidden="true"
        />
      );
    case 'warn':
      return (
        <AlertTriangle
          className={className}
          style={{ color: 'var(--status-warn)' }}
          aria-hidden="true"
        />
      );
    case 'fail':
      return (
        <XCircle className={className} style={{ color: 'var(--status-fail)' }} aria-hidden="true" />
      );
    case 'inconclusive':
      return (
        <HelpCircle
          className={className}
          style={{ color: 'var(--status-info)' }}
          aria-hidden="true"
        />
      );
    case 'not_applicable':
      return (
        <MinusCircle
          className={className}
          style={{ color: 'var(--status-muted)' }}
          aria-hidden="true"
        />
      );
  }
}
