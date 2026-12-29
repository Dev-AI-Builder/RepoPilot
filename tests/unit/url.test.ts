import { describe, expect, it } from 'vitest';
import { isSafeHttpUrl, parseGitHubRepoInput, resolveRepoRelativePath } from '../../src/utils/url';

describe('parseGitHubRepoInput', () => {
  it('accepts full GitHub HTTPS URLs and normalizes them', () => {
    expect(parseGitHubRepoInput('https://github.com/vitejs/vite')).toEqual({
      owner: 'vitejs',
      repo: 'vite',
      fullName: 'vitejs/vite',
      canonicalUrl: 'https://github.com/vitejs/vite',
    });
  });

  it('strips .git suffix and trailing slashes', () => {
    expect(parseGitHubRepoInput('https://github.com/facebook/react.git/')).toEqual({
      owner: 'facebook',
      repo: 'react',
      fullName: 'facebook/react',
      canonicalUrl: 'https://github.com/facebook/react',
    });
  });

  it('accepts owner/repo shorthand and subpaths like /tree/main', () => {
    expect(parseGitHubRepoInput('expressjs/express')?.fullName).toBe('expressjs/express');
    expect(parseGitHubRepoInput('https://github.com/owner/repo/tree/main')?.fullName).toBe(
      'owner/repo',
    );
  });

  it('rejects non-GitHub hosts, credentials, unsafe schemes, and invalid inputs', () => {
    expect(parseGitHubRepoInput('')).toBeNull();
    expect(parseGitHubRepoInput('https://gitlab.com/org/repo')).toBeNull();
    expect(parseGitHubRepoInput('https://user:pass@github.com/org/repo')).toBeNull();
    expect(parseGitHubRepoInput('javascript:alert(1)')).toBeNull();
    expect(parseGitHubRepoInput('https://github.com/settings/tokens')).toBeNull();
    expect(parseGitHubRepoInput('https://github.com/only-owner')).toBeNull();
    expect(parseGitHubRepoInput('https://github.com/a/b/unknown/path')).toBeNull();
    expect(parseGitHubRepoInput('owner/..')).toBeNull();
  });
});

describe('isSafeHttpUrl', () => {
  it('allows only http and https', () => {
    expect(isSafeHttpUrl('https://github.com')).toBe(true);
    expect(isSafeHttpUrl('http://example.com')).toBe(true);
    expect(isSafeHttpUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeHttpUrl('data:text/html,<script>')).toBe(false);
  });
});

describe('resolveRepoRelativePath', () => {
  it('resolves nested paths and blocks traversal outside repo root', () => {
    expect(resolveRepoRelativePath('README.md', './docs/guide.md#intro')).toBe('docs/guide.md');
    expect(resolveRepoRelativePath('docs/sub/page.md', '../guide.md')).toBe('docs/guide.md');
    expect(resolveRepoRelativePath('docs/page.md', '../../etc/passwd')).toBeNull();
  });
});
