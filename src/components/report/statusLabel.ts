import type { CheckStatus } from '../../types/analysis';

export function statusLabel(status: CheckStatus): string {
  switch (status) {
    case 'pass':
      return 'Passed';
    case 'warn':
      return 'Warning';
    case 'fail':
      return 'Failed';
    case 'inconclusive':
      return 'Inconclusive';
    case 'not_applicable':
      return 'N/A';
  }
}
