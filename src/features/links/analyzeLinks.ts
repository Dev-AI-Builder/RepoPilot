import type { Root, Link, Definition, Image, Node } from 'mdast';
import type { CheckResult, ExtractedLink, LinkSummary } from '../../types/analysis';
import type { GitHubTreeEntry } from '../../types/github';
import { isSafeHttpUrl, resolveRepoRelativePath } from '../../utils/url';
import { slugifyHeading } from '../../utils/format';

const MAX_EXTERNAL_CHECKS = 25;
const EXTERNAL_CONCURRENCY = 4;
const EXTERNAL_TIMEOUT_MS = 5_000;

function walk(node: Node, fn: (n: Node) => void): void {
  fn(node);
  if ('children' in node && Array.isArray(node.children)) {
    for (const child of node.children as Node[]) {
      walk(child, fn);
    }
  }
}

function getLinkText(node: Node): string {
  if ('alt' in node && typeof node.alt === 'string') return node.alt;
  if ('label' in node && typeof node.label === 'string') return node.label;
  if ('children' in node && Array.isArray(node.children)) {
    return (node.children as Node[])
      .map((child) => ('value' in child && typeof child.value === 'string' ? child.value : ''))
      .join('')
      .trim();
  }
  return '';
}

function classifyRawLink(raw: string): ExtractedLink['kind'] {
  const trimmed = raw.trim();
  if (!trimmed) return 'malformed';
  if (trimmed.startsWith('#')) return 'anchor';
  if (/^mailto:/i.test(trimmed)) return 'mailto';
  if (/^(javascript|data|vbscript|file):/i.test(trimmed)) return 'unsafe';
  if (/^https?:\/\//i.test(trimmed)) {
    return isSafeHttpUrl(trimmed) ? 'external' : 'malformed';
  }
  if (/^\/\//.test(trimmed)) {
    return isSafeHttpUrl(`https:${trimmed}`) ? 'external' : 'malformed';
  }
  if (/^[a-z][a-z0-9+.-]*:/i.test(trimmed)) {
    return 'unsafe';
  }
  return 'internal';
}

async function probeExternalUrl(
  url: string,
  fetchImpl: typeof fetch,
  signal?: AbortSignal,
): Promise<{ status: ExtractedLink['status']; detail: string; httpStatus?: number }> {
  const controller = new AbortController();
  const onAbort = () => controller.abort();
  signal?.addEventListener('abort', onAbort, { once: true });
  const timer = window.setTimeout(() => controller.abort(), EXTERNAL_TIMEOUT_MS);

  try {
    const response = await fetchImpl(url, {
      method: 'HEAD',
      redirect: 'follow',
      signal: controller.signal,
    });

    if (response.type === 'opaque') {
      return {
        status: 'inconclusive',
        detail: 'Opaque browser response — status cannot be verified client-side.',
      };
    }

    if (response.ok) {
      return {
        status: 'pass',
        httpStatus: response.status,
        detail: `Reachable (HTTP ${response.status}).`,
      };
    }

    if (response.status === 404 || response.status === 410) {
      return {
        status: 'fail',
        httpStatus: response.status,
        detail: `Broken link (HTTP ${response.status}).`,
      };
    }

    // 405 Method Not Allowed, 403 bot protection, 429 rate limit -> inconclusive
    return {
      status: 'inconclusive',
      httpStatus: response.status,
      detail: `Returned HTTP ${response.status}; automated browser check is inconclusive.`,
    };
  } catch {
    if (signal?.aborted) {
      return {
        status: 'inconclusive',
        detail: 'Check cancelled before completion.',
      };
    }
    return {
      status: 'inconclusive',
      detail:
        'Blocked by CORS policy, timeout, or network restriction — verify manually in your browser.',
    };
  } finally {
    window.clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
  }
}

export interface AnalyzeLinksOptions {
  ast: Root | null;
  sourceFile: string;
  headings: string[];
  treeEntries: GitHubTreeEntry[];
  treeTruncated: boolean;
  fetchImpl?: typeof fetch;
  signal?: AbortSignal;
  checkExternal?: boolean;
}

export async function analyzeDocumentationLinks(
  options: AnalyzeLinksOptions,
): Promise<{ summary: LinkSummary; checks: CheckResult[] }> {
  const {
    ast,
    sourceFile,
    headings,
    treeEntries,
    treeTruncated,
    fetchImpl = fetch,
    signal,
    checkExternal = true,
  } = options;

  if (!ast) {
    return {
      summary: {
        total: 0,
        checkedExternal: 0,
        skippedExternal: 0,
        passed: 0,
        failed: 0,
        inconclusive: 0,
        malformed: 0,
        links: [],
      },
      checks: [
        {
          id: 'links-syntax',
          category: 'links',
          title: 'Link syntax & safety',
          status: 'not_applicable',
          maxPoints: 3,
          earnedPoints: 0,
          summary: 'No README available to scan for links.',
          reason: 'Add a README file to enable documentation link checks.',
        },
        {
          id: 'links-internal',
          category: 'links',
          title: 'Internal documentation links',
          status: 'not_applicable',
          maxPoints: 4,
          earnedPoints: 0,
          summary: 'No README available to validate internal paths.',
          reason: 'Internal links are validated against the repository file tree.',
        },
        {
          id: 'links-external',
          category: 'links',
          title: 'External link health',
          status: 'not_applicable',
          maxPoints: 3,
          earnedPoints: 0,
          summary: 'No README available to check external links.',
          reason: 'External link verification runs only on accessible documentation links.',
        },
      ],
    };
  }

  // Index repository files and directories (case-insensitive map for robustness)
  const treeSet = new Set<string>();
  const dirSet = new Set<string>();
  for (const entry of treeEntries) {
    const norm = entry.path.toLowerCase();
    if (entry.type === 'blob') {
      treeSet.add(norm);
    } else if (entry.type === 'tree') {
      dirSet.add(norm);
    }
  }

  // Index heading anchor slugs (with GitHub-style duplicate suffixes)
  const anchorSet = new Set<string>();
  const slugCounts = new Map<string, number>();
  for (const heading of headings) {
    const base = slugifyHeading(heading);
    if (!base) continue;
    const count = slugCounts.get(base) ?? 0;
    slugCounts.set(base, count + 1);
    anchorSet.add(count === 0 ? base : `${base}-${count}`);
  }

  const seenUrls = new Set<string>();
  const extracted: ExtractedLink[] = [];

  walk(ast, (node) => {
    if (node.type === 'link' || node.type === 'definition' || node.type === 'image') {
      const typed = node as Link | Definition | Image;
      const raw = typed.url?.trim() ?? '';
      const line = typed.position?.start?.line ?? 0;
      const dedupeKey = `${line}:${raw}`;
      if (seenUrls.has(dedupeKey)) return;
      seenUrls.add(dedupeKey);

      const kind = classifyRawLink(raw);
      const text = getLinkText(node) || raw;

      if (kind === 'malformed') {
        extracted.push({
          raw,
          text,
          sourceFile,
          line,
          kind,
          status: 'fail',
          detail: 'Empty or malformed URL.',
        });
      } else if (kind === 'unsafe') {
        extracted.push({
          raw,
          text,
          sourceFile,
          line,
          kind,
          status: 'fail',
          detail: 'Disallowed or unsafe URL scheme detected.',
        });
      } else if (kind === 'mailto') {
        extracted.push({
          raw,
          text,
          sourceFile,
          line,
          kind,
          status: 'pass',
          detail: 'Email link syntax valid.',
        });
      } else if (kind === 'anchor') {
        const slug = raw.slice(1).toLowerCase();
        if (!slug) {
          extracted.push({
            raw,
            text,
            sourceFile,
            line,
            kind,
            status: 'fail',
            detail: 'Empty heading anchor link (#).',
          });
        } else if (anchorSet.has(slug)) {
          extracted.push({
            raw,
            text,
            sourceFile,
            line,
            kind,
            status: 'pass',
            detail: 'Matches a heading in this README.',
          });
        } else {
          extracted.push({
            raw,
            text,
            sourceFile,
            line,
            kind,
            status: 'fail',
            detail: `No heading anchor matching "#${slug}" was found in ${sourceFile}.`,
          });
        }
      } else if (kind === 'internal') {
        const resolved = resolveRepoRelativePath(sourceFile, raw);
        if (resolved === null) {
          extracted.push({
            raw,
            text,
            sourceFile,
            line,
            kind,
            status: 'fail',
            detail: 'Relative path escapes the repository root.',
          });
        } else {
          const clean = resolved.replace(/\/+$/, '').toLowerCase();
          if (!clean || treeSet.has(clean) || dirSet.has(clean)) {
            extracted.push({
              raw,
              text,
              sourceFile,
              line,
              kind,
              status: 'pass',
              detail: clean
                ? `Target "${resolved}" exists in repository tree.`
                : 'Points to repository root.',
            });
          } else if (treeTruncated) {
            extracted.push({
              raw,
              text,
              sourceFile,
              line,
              kind,
              status: 'inconclusive',
              detail: `Repository tree was truncated by GitHub; cannot confirm whether "${resolved}" exists.`,
            });
          } else {
            extracted.push({
              raw,
              text,
              sourceFile,
              line,
              kind,
              status: 'fail',
              detail: `Target "${resolved}" was not found in the repository file tree.`,
            });
          }
        }
      } else {
        const normalizedExternal = raw.startsWith('//') ? `https:${raw}` : raw;
        extracted.push({
          raw: normalizedExternal,
          text,
          sourceFile,
          line,
          kind: 'external',
          status: 'inconclusive',
          detail: 'Pending external check.',
        });
      }
    }
  });

  // Dedupe external URLs before bounded network probing
  const uniqueExternal = Array.from(
    new Set(extracted.filter((l) => l.kind === 'external').map((l) => l.raw)),
  );
  const toCheck = checkExternal ? uniqueExternal.slice(0, MAX_EXTERNAL_CHECKS) : [];
  const skippedExternal = Math.max(0, uniqueExternal.length - toCheck.length);

  const probeResults = new Map<
    string,
    { status: ExtractedLink['status']; detail: string; httpStatus?: number }
  >();

  // Bounded concurrency worker pool
  let cursor = 0;
  async function worker() {
    while (cursor < toCheck.length) {
      const idx = cursor++;
      const url = toCheck[idx];
      if (!url) continue;
      probeResults.set(url, await probeExternalUrl(url, fetchImpl, signal));
    }
  }

  const workers = Array.from({ length: Math.min(EXTERNAL_CONCURRENCY, toCheck.length) }, () =>
    worker(),
  );
  await Promise.all(workers);

  for (const link of extracted) {
    if (link.kind !== 'external') continue;
    const probed = probeResults.get(link.raw);
    if (probed) {
      link.status = probed.status;
      link.detail = probed.detail;
      link.httpStatus = probed.httpStatus;
    } else {
      link.status = 'inconclusive';
      link.detail = checkExternal
        ? `Skipped to stay within the ${MAX_EXTERNAL_CHECKS}-link external check cap.`
        : 'External checks disabled for this run.';
    }
  }

  const malformed = extracted.filter((l) => l.kind === 'malformed' || l.kind === 'unsafe').length;
  const internalLinks = extracted.filter((l) => l.kind === 'internal' || l.kind === 'anchor');
  const internalFailed = internalLinks.filter((l) => l.status === 'fail').length;
  const internalInconclusive = internalLinks.filter((l) => l.status === 'inconclusive').length;
  const externalLinks = extracted.filter((l) => l.kind === 'external');
  const externalPassed = externalLinks.filter((l) => l.status === 'pass').length;
  const externalFailed = externalLinks.filter((l) => l.status === 'fail').length;
  const externalInconclusive = externalLinks.filter((l) => l.status === 'inconclusive').length;

  const summary: LinkSummary = {
    total: extracted.length,
    checkedExternal: toCheck.length,
    skippedExternal,
    passed: extracted.filter((l) => l.status === 'pass').length,
    failed: extracted.filter((l) => l.status === 'fail').length,
    inconclusive: extracted.filter((l) => l.status === 'inconclusive').length,
    malformed,
    links: extracted,
  };

  const checks: CheckResult[] = [
    malformed === 0
      ? {
          id: 'links-syntax',
          category: 'links',
          title: 'Link syntax & safety',
          status: 'pass',
          maxPoints: 3,
          earnedPoints: 3,
          summary:
            extracted.length > 0
              ? `All ${extracted.length} extracted links use valid, safe syntax.`
              : 'No malformed or unsafe links detected.',
          reason:
            'Checks for empty URLs, malformed syntax, and unsafe schemes such as javascript:.',
        }
      : {
          id: 'links-syntax',
          category: 'links',
          title: 'Link syntax & safety',
          status: 'fail',
          maxPoints: 3,
          earnedPoints: 0,
          summary: `Found ${malformed} malformed or unsafe link${malformed === 1 ? '' : 's'}.`,
          reason: 'Fix invalid URL syntax and remove any disallowed URI schemes.',
        },
    internalLinks.length === 0
      ? {
          id: 'links-internal',
          category: 'links',
          title: 'Internal documentation links',
          status: 'not_applicable',
          maxPoints: 4,
          earnedPoints: 0,
          summary: 'No internal file or heading anchor links found in README.',
          reason: 'Not applicable when all links are external.',
        }
      : internalFailed === 0 && internalInconclusive === 0
        ? {
            id: 'links-internal',
            category: 'links',
            title: 'Internal documentation links',
            status: 'pass',
            maxPoints: 4,
            earnedPoints: 4,
            summary: `All ${internalLinks.length} internal links and anchors resolved cleanly.`,
            reason:
              'Verified directly against the fetched repository tree and README heading slugs.',
          }
        : internalFailed > 0
          ? {
              id: 'links-internal',
              category: 'links',
              title: 'Internal documentation links',
              status: internalFailed >= internalLinks.length ? 'fail' : 'warn',
              maxPoints: 4,
              earnedPoints: Math.max(
                0,
                Math.round(4 * ((internalLinks.length - internalFailed) / internalLinks.length)),
              ),
              summary: `${internalFailed} of ${internalLinks.length} internal link${internalLinks.length === 1 ? '' : 's'} appear broken.`,
              reason:
                'Update renamed paths or missing heading anchors so readers do not hit 404 pages.',
            }
          : {
              id: 'links-internal',
              category: 'links',
              title: 'Internal documentation links',
              status: 'inconclusive',
              maxPoints: 4,
              earnedPoints: 0,
              summary: `${internalInconclusive} internal link${internalInconclusive === 1 ? '' : 's'} could not be confirmed due to truncated tree.`,
              reason: 'GitHub truncated the recursive tree response for this large repository.',
            },
    externalLinks.length === 0
      ? {
          id: 'links-external',
          category: 'links',
          title: 'External link health',
          status: 'not_applicable',
          maxPoints: 3,
          earnedPoints: 0,
          summary: 'No external HTTP(S) links found in README.',
          reason: 'External link checks only run when documentation contains HTTP(S) links.',
        }
      : externalFailed > 0
        ? {
            id: 'links-external',
            category: 'links',
            title: 'External link health',
            status: externalPassed === 0 ? 'fail' : 'warn',
            maxPoints: 3,
            earnedPoints: externalPassed > 0 ? 1 : 0,
            summary: `${externalFailed} broken, ${externalPassed} reachable, ${externalInconclusive} inconclusive external link${externalLinks.length === 1 ? '' : 's'}.`,
            reason:
              'External links returning HTTP 404/410 are flagged. CORS-blocked and rate-limited hosts are marked inconclusive instead of failed.',
          }
        : externalPassed > 0
          ? {
              id: 'links-external',
              category: 'links',
              title: 'External link health',
              status: 'pass',
              maxPoints: 3,
              earnedPoints: 3,
              summary: `${externalPassed} reachable, ${externalInconclusive} inconclusive external link${externalLinks.length === 1 ? '' : 's'}.`,
              reason:
                externalInconclusive > 0
                  ? 'Browser CORS policies prevent confirming every external host; none returned 404/410.'
                  : 'All checked external links responded with a healthy status.',
            }
          : {
              id: 'links-external',
              category: 'links',
              title: 'External link health',
              status: 'inconclusive',
              maxPoints: 3,
              earnedPoints: 0,
              summary: `${externalInconclusive} external link${externalLinks.length === 1 ? '' : 's'} could not be verified from the browser.`,
              reason:
                'Browser CORS policies, timeouts, or bot protections blocked automated checks. These links are excluded from score penalties.',
            },
  ];

  return { summary, checks };
}
