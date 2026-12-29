// Pure in-memory GitHub Personal Access Token holder for higher API rate limits.
// Never persisted to localStorage, sessionStorage, cookies, URLs, or logs.

let sessionToken: string | null = null;

export function getSessionGitHubToken(): string | null {
  return sessionToken;
}

export function setSessionGitHubToken(token: string | null): void {
  const trimmed = token?.trim() ?? '';
  sessionToken = trimmed.length > 0 ? trimmed : null;
}

export function hasSessionGitHubToken(): boolean {
  return sessionToken !== null;
}
