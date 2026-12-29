import type { GitHubRepo, GitHubTreeResponse, RateLimitInfo } from '../../types/github';
import { getCachedValue, setCachedValue } from './cache';
import { GitHubApiError, parseRateLimitHeaders } from './errors';
import { getSessionGitHubToken } from './sessionToken';

const GITHUB_API_BASE = 'https://api.github.com';
const DEFAULT_TIMEOUT_MS = 12_000;

export interface FetchResult<T> {
  data: T;
  rateLimit?: RateLimitInfo;
  fromCache: boolean;
}

export interface ReadmeFetchResult {
  exists: boolean;
  path: string | null;
  content: string;
  byteSize: number;
  rateLimit?: RateLimitInfo;
  fromCache: boolean;
}

export interface GitHubClientOptions {
  fetchImpl?: typeof fetch;
  signal?: AbortSignal;
  skipCache?: boolean;
  timeoutMs?: number;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object';
}

function isValidRepoPayload(value: unknown): value is GitHubRepo {
  if (!isObject(value)) return false;
  return (
    typeof value.name === 'string' &&
    typeof value.full_name === 'string' &&
    typeof value.html_url === 'string' &&
    typeof value.default_branch === 'string' &&
    isObject(value.owner) &&
    typeof value.owner.login === 'string'
  );
}

function isValidTreePayload(value: unknown): value is GitHubTreeResponse {
  if (!isObject(value)) return false;
  return typeof value.truncated === 'boolean' && Array.isArray(value.tree);
}

function encodePathSegment(segment: string): string {
  return encodeURIComponent(segment);
}

function encodeRepoPath(path: string): string {
  return path.split('/').map(encodeURIComponent).join('/');
}

async function performFetch(
  url: string,
  headers: Record<string, string>,
  options: GitHubClientOptions = {},
): Promise<Response> {
  const fetchFn = options.fetchImpl ?? fetch;
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const controller = new AbortController();

  const onExternalAbort = () => controller.abort();
  if (options.signal) {
    if (options.signal.aborted) {
      throw new GitHubApiError({
        kind: 'ABORTED',
        message: 'The analysis was cancelled before completing.',
      });
    }
    options.signal.addEventListener('abort', onExternalAbort, { once: true });
  }

  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  const token = url.startsWith(`${GITHUB_API_BASE}/`) ? getSessionGitHubToken() : null;
  const authHeader: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {};

  try {
    return await fetchFn(url, {
      method: 'GET',
      headers: {
        Accept: 'application/vnd.github+json',
        ...authHeader,
        ...headers,
      },
      signal: controller.signal,
    });
  } catch (error) {
    if (options.signal?.aborted) {
      throw new GitHubApiError({
        kind: 'ABORTED',
        message: 'The analysis was cancelled before completing.',
      });
    }
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new GitHubApiError({
        kind: 'NETWORK_ERROR',
        message: 'GitHub took too long to respond. Please try again.',
      });
    }
    throw new GitHubApiError({
      kind: 'NETWORK_ERROR',
      message: 'Could not connect to the GitHub API. Check your network connection and retry.',
    });
  } finally {
    window.clearTimeout(timer);
    options.signal?.removeEventListener('abort', onExternalAbort);
  }
}

function mapHttpError(
  status: number,
  rateLimit: RateLimitInfo | undefined,
  context: 'repo' | 'tree' | 'readme' | 'file',
): GitHubApiError {
  if (status === 429 || (status === 403 && rateLimit?.remaining === 0)) {
    const resetText = rateLimit?.resetAt
      ? ` Quota resets around ${rateLimit.resetAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}.`
      : '';
    return new GitHubApiError({
      kind: 'RATE_LIMITED',
      status,
      rateLimit,
      message: `GitHub public API rate limit reached (60 requests/hour per IP).${resetText}`,
    });
  }

  if (status === 403) {
    return new GitHubApiError({
      kind: 'FORBIDDEN',
      status,
      rateLimit,
      message: 'Access to this resource was denied by GitHub (HTTP 403).',
    });
  }

  if (status === 409 && context === 'tree') {
    return new GitHubApiError({
      kind: 'EMPTY_REPO',
      status,
      rateLimit,
      message: 'This repository appears to be empty (no commits yet).',
    });
  }

  if (status === 404) {
    const message =
      context === 'repo'
        ? 'Repository not found. It may have been deleted, renamed, or set to private.'
        : 'Requested repository file was not found.';
    return new GitHubApiError({ kind: 'NOT_FOUND', status, rateLimit, message });
  }

  return new GitHubApiError({
    kind: 'INVALID_RESPONSE',
    status,
    rateLimit,
    message: `GitHub returned an unexpected response (HTTP ${status}).`,
  });
}

function decodeBase64Utf8(base64: string): string {
  const cleaned = base64.replace(/\s+/g, '');
  const binary = atob(cleaned);
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  return new TextDecoder('utf-8', { fatal: false }).decode(bytes);
}

export async function fetchRepositoryMetadata(
  owner: string,
  repo: string,
  options: GitHubClientOptions = {},
): Promise<FetchResult<GitHubRepo>> {
  const cacheKey = `repo:${owner.toLowerCase()}/${repo.toLowerCase()}`;
  if (!options.skipCache) {
    const cached = getCachedValue<FetchResult<GitHubRepo>>(cacheKey);
    if (cached) return { ...cached, fromCache: true };
  }

  const url = `${GITHUB_API_BASE}/repos/${encodePathSegment(owner)}/${encodePathSegment(repo)}`;
  const response = await performFetch(url, {}, options);
  const rateLimit = parseRateLimitHeaders(response.headers);

  if (!response.ok) {
    throw mapHttpError(response.status, rateLimit, 'repo');
  }

  let json: unknown;
  try {
    json = await response.json();
  } catch {
    throw new GitHubApiError({
      kind: 'INVALID_RESPONSE',
      status: response.status,
      rateLimit,
      message: 'Received malformed JSON while reading repository metadata.',
    });
  }

  if (!isValidRepoPayload(json)) {
    throw new GitHubApiError({
      kind: 'INVALID_RESPONSE',
      status: response.status,
      rateLimit,
      message: 'Repository metadata payload was missing required fields.',
    });
  }

  if (json.private) {
    throw new GitHubApiError({
      kind: 'NOT_FOUND',
      status: 404,
      rateLimit,
      message: 'RepoPilot analyzes public repositories only.',
    });
  }

  const result: FetchResult<GitHubRepo> = { data: json, rateLimit, fromCache: false };
  setCachedValue(cacheKey, result);
  return result;
}

export async function fetchRepositoryTree(
  owner: string,
  repo: string,
  defaultBranch: string,
  options: GitHubClientOptions = {},
): Promise<FetchResult<GitHubTreeResponse>> {
  const cacheKey = `tree:${owner.toLowerCase()}/${repo.toLowerCase()}@${defaultBranch}`;
  if (!options.skipCache) {
    const cached = getCachedValue<FetchResult<GitHubTreeResponse>>(cacheKey);
    if (cached) return { ...cached, fromCache: true };
  }

  const url = `${GITHUB_API_BASE}/repos/${encodePathSegment(owner)}/${encodePathSegment(repo)}/git/trees/${encodePathSegment(defaultBranch)}?recursive=1`;
  const response = await performFetch(url, {}, options);
  const rateLimit = parseRateLimitHeaders(response.headers);

  if (!response.ok) {
    throw mapHttpError(response.status, rateLimit, 'tree');
  }

  let json: unknown;
  try {
    json = await response.json();
  } catch {
    throw new GitHubApiError({
      kind: 'INVALID_RESPONSE',
      status: response.status,
      rateLimit,
      message: 'Received malformed JSON while reading the repository file tree.',
    });
  }

  if (!isValidTreePayload(json)) {
    throw new GitHubApiError({
      kind: 'INVALID_RESPONSE',
      status: response.status,
      rateLimit,
      message: 'Repository file tree payload was missing required fields.',
    });
  }

  const result: FetchResult<GitHubTreeResponse> = { data: json, rateLimit, fromCache: false };
  setCachedValue(cacheKey, result);
  return result;
}

export async function fetchRepositoryReadme(
  owner: string,
  repo: string,
  options: GitHubClientOptions = {},
): Promise<ReadmeFetchResult> {
  const cacheKey = `readme:${owner.toLowerCase()}/${repo.toLowerCase()}`;
  if (!options.skipCache) {
    const cached = getCachedValue<ReadmeFetchResult>(cacheKey);
    if (cached) return { ...cached, fromCache: true };
  }

  const url = `${GITHUB_API_BASE}/repos/${encodePathSegment(owner)}/${encodePathSegment(repo)}/readme`;
  const response = await performFetch(url, {}, options);
  const rateLimit = parseRateLimitHeaders(response.headers);

  if (response.status === 404) {
    const missing: ReadmeFetchResult = {
      exists: false,
      path: null,
      content: '',
      byteSize: 0,
      rateLimit,
      fromCache: false,
    };
    setCachedValue(cacheKey, missing);
    return missing;
  }

  if (!response.ok) {
    throw mapHttpError(response.status, rateLimit, 'readme');
  }

  let json: unknown;
  try {
    json = await response.json();
  } catch {
    throw new GitHubApiError({
      kind: 'INVALID_RESPONSE',
      status: response.status,
      rateLimit,
      message: 'Received malformed JSON while reading README metadata.',
    });
  }

  if (!isObject(json)) {
    throw new GitHubApiError({
      kind: 'INVALID_RESPONSE',
      status: response.status,
      rateLimit,
      message: 'README payload was invalid.',
    });
  }

  const path = typeof json.path === 'string' ? json.path : 'README.md';
  const encoding = typeof json.encoding === 'string' ? json.encoding : '';
  const rawContent = typeof json.content === 'string' ? json.content : '';
  const content = encoding === 'base64' ? decodeBase64Utf8(rawContent) : rawContent;
  const byteSize =
    typeof json.size === 'number' ? json.size : new TextEncoder().encode(content).length;

  const result: ReadmeFetchResult = {
    exists: true,
    path,
    content,
    byteSize,
    rateLimit,
    fromCache: false,
  };
  setCachedValue(cacheKey, result);
  return result;
}

export async function fetchRepositoryFileText(
  owner: string,
  repo: string,
  path: string,
  options: GitHubClientOptions = {},
): Promise<FetchResult<string | null>> {
  const cacheKey = `file:${owner.toLowerCase()}/${repo.toLowerCase()}:${path}`;
  if (!options.skipCache) {
    const cached = getCachedValue<FetchResult<string | null>>(cacheKey);
    if (cached) return { ...cached, fromCache: true };
  }

  const url = `${GITHUB_API_BASE}/repos/${encodePathSegment(owner)}/${encodePathSegment(repo)}/contents/${encodeRepoPath(path)}`;
  const response = await performFetch(url, { Accept: 'application/vnd.github.raw+json' }, options);
  const rateLimit = parseRateLimitHeaders(response.headers);

  if (response.status === 404) {
    const missing: FetchResult<string | null> = { data: null, rateLimit, fromCache: false };
    setCachedValue(cacheKey, missing);
    return missing;
  }

  if (!response.ok) {
    throw mapHttpError(response.status, rateLimit, 'file');
  }

  const text = await response.text();
  // Cap inspected file text at 200 KB to avoid memory spikes on giant files
  const bounded = text.length > 200_000 ? text.slice(0, 200_000) : text;
  const result: FetchResult<string | null> = { data: bounded, rateLimit, fromCache: false };
  setCachedValue(cacheKey, result);
  return result;
}
