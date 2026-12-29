import type { GitHubErrorKind, GitHubServiceError, RateLimitInfo } from '../../types/github';

export class GitHubApiError extends Error {
  readonly kind: GitHubErrorKind;
  readonly status?: number;
  readonly rateLimit?: RateLimitInfo;

  constructor(details: GitHubServiceError) {
    super(details.message);
    this.name = 'GitHubApiError';
    this.kind = details.kind;
    this.status = details.status;
    this.rateLimit = details.rateLimit;
  }

  toJSON(): GitHubServiceError {
    return {
      kind: this.kind,
      message: this.message,
      status: this.status,
      rateLimit: this.rateLimit,
    };
  }
}

export function parseRateLimitHeaders(headers: Headers): RateLimitInfo | undefined {
  const limitRaw = headers.get('x-ratelimit-limit');
  const remainingRaw = headers.get('x-ratelimit-remaining');
  const resetRaw = headers.get('x-ratelimit-reset');
  if (!limitRaw || !remainingRaw || !resetRaw) return undefined;

  const limit = Number.parseInt(limitRaw, 10);
  const remaining = Number.parseInt(remainingRaw, 10);
  const resetSec = Number.parseInt(resetRaw, 10);
  if (!Number.isFinite(limit) || !Number.isFinite(remaining) || !Number.isFinite(resetSec)) {
    return undefined;
  }

  return {
    limit,
    remaining,
    resetAt: new Date(resetSec * 1000),
  };
}

export function toUserErrorMessage(error: unknown): GitHubServiceError {
  if (error instanceof GitHubApiError) {
    return error.toJSON();
  }
  if (error instanceof DOMException && error.name === 'AbortError') {
    return {
      kind: 'ABORTED',
      message: 'The analysis was cancelled before completing.',
    };
  }
  return {
    kind: 'NETWORK_ERROR',
    message:
      'Unable to reach GitHub. Check your internet connection or try again in a few moments.',
  };
}
