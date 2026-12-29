export interface ParsedGitHubRepo {
  owner: string;
  repo: string;
  fullName: string;
  canonicalUrl: string;
}

const OWNER_REGEX = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$/;
const REPO_REGEX = /^[A-Za-z0-9._-]{1,100}$/;

const RESERVED_OWNER_SEGMENTS = new Set([
  'about',
  'blog',
  'collections',
  'contact',
  'customer-stories',
  'enterprise',
  'events',
  'explore',
  'features',
  'gist',
  'issues',
  'login',
  'marketplace',
  'new',
  'notifications',
  'organizations',
  'pricing',
  'pulls',
  'search',
  'security',
  'settings',
  'site',
  'sponsors',
  'topics',
  'trending',
]);

/**
 * Strictly parses a public GitHub repository URL or `owner/repo` shorthand.
 * Rejects non-GitHub hosts, credentials, unsafe schemes, and invalid segments.
 */
export function parseGitHubRepoInput(input: string): ParsedGitHubRepo | null {
  const trimmed = input.trim();
  if (!trimmed || trimmed.length > 300) return null;

  // Reject embedded whitespace or ASCII control characters
  if (
    /\s/.test(trimmed) ||
    Array.from(trimmed).some((ch) => {
      const code = ch.charCodeAt(0);
      return code <= 0x1f || code === 0x7f;
    })
  ) {
    return null;
  }

  let owner: string | undefined;
  let repo: string | undefined;

  // Accept shorthand `owner/repo` or `owner/repo.git`
  if (!trimmed.includes('://') && !trimmed.includes('github.com')) {
    const clean = trimmed.replace(/^\/+|\/+$/g, '');
    const parts = clean.split('/');
    if (parts.length !== 2) return null;
    [owner, repo] = parts;
  } else {
    const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    let parsed: URL;
    try {
      parsed = new URL(withProtocol);
    } catch {
      return null;
    }

    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    if (parsed.username || parsed.password) return null;

    const host = parsed.hostname.toLowerCase();
    if (host !== 'github.com' && host !== 'www.github.com') return null;

    const segments = parsed.pathname.split('/').filter(Boolean);
    if (segments.length < 2) return null;

    // Only allow repo root or standard GitHub subpaths like /tree/<branch>, /blob/...
    if (segments.length > 2) {
      const sub = segments[2]?.toLowerCase();
      if (
        sub !== 'tree' &&
        sub !== 'blob' &&
        sub !== 'issues' &&
        sub !== 'pulls' &&
        sub !== 'releases' &&
        sub !== 'actions' &&
        sub !== 'wiki'
      ) {
        // Still allow common repo URLs with trailing extra slash, otherwise reject arbitrary deep paths?
        return null;
      }
    }

    [owner, repo] = segments;
  }

  if (!owner || !repo) return null;

  // Strip optional .git suffix
  const cleanRepo = repo.replace(/\.git$/i, '');

  if (cleanRepo === '.' || cleanRepo === '..') return null;
  if (!OWNER_REGEX.test(owner) || !REPO_REGEX.test(cleanRepo)) return null;
  if (RESERVED_OWNER_SEGMENTS.has(owner.toLowerCase())) return null;

  return {
    owner,
    repo: cleanRepo,
    fullName: `${owner}/${cleanRepo}`,
    canonicalUrl: `https://github.com/${owner}/${cleanRepo}`,
  };
}

/**
 * Checks whether a URL uses an allowed safe navigation scheme (http/https).
 */
export function isSafeHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

/**
 * Normalizes a relative repo path against the directory of a source Markdown file.
 * Returns null if the path escapes the repository root.
 */
export function resolveRepoRelativePath(sourceFile: string, targetPath: string): string | null {
  const withoutQueryHash = targetPath.split('#')[0]?.split('?')[0] ?? '';
  if (!withoutQueryHash) return null;

  let decoded = withoutQueryHash;
  try {
    decoded = decodeURIComponent(withoutQueryHash);
  } catch {
    // Keep original if percent-encoding is malformed
  }

  const isRootAbsolute = decoded.startsWith('/');
  const sourceDir = isRootAbsolute ? [] : sourceFile.split('/').slice(0, -1).filter(Boolean);

  const combined = [...sourceDir, ...decoded.split('/')];
  const resolved: string[] = [];

  for (const segment of combined) {
    if (!segment || segment === '.') continue;
    if (segment === '..') {
      if (resolved.length === 0) return null;
      resolved.pop();
    } else {
      resolved.push(segment);
    }
  }

  return resolved.join('/');
}
