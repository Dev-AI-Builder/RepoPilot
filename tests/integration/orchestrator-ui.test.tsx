import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { runRepositoryAnalysis } from '../../src/features/orchestrator';
import { GitHubApiError } from '../../src/services/github/errors';
import { App } from '../../src/App';
import { HEALTHY_README, HEALTHY_REPO, HEALTHY_TREE } from '../fixtures/repositories';

function encodeBase64(text: string): string {
  return btoa(unescape(encodeURIComponent(text)));
}

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...headers },
  });
}

describe('runRepositoryAnalysis orchestrator', () => {
  it('completes a full healthy analysis using mocked GitHub API calls', async () => {
    const mockFetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith('/repos/acme/awesome-cli')) {
        return jsonResponse(HEALTHY_REPO, 200, {
          'x-ratelimit-limit': '60',
          'x-ratelimit-remaining': '59',
          'x-ratelimit-reset': String(Math.floor(Date.now() / 1000) + 3600),
        });
      }
      if (url.includes('/git/trees/')) {
        return jsonResponse({ sha: 'tree1', truncated: false, tree: HEALTHY_TREE });
      }
      if (url.endsWith('/readme')) {
        return jsonResponse({
          path: 'README.md',
          encoding: 'base64',
          size: HEALTHY_README.length,
          content: encodeBase64(HEALTHY_README),
        });
      }
      return new Response(null, { status: 200 });
    });

    const report = await runRepositoryAnalysis({
      input: 'https://github.com/acme/awesome-cli',
      fetchImpl: mockFetch,
    });

    expect(report.owner).toBe('acme');
    expect(report.repo).toBe('awesome-cli');
    expect(report.overall.score).toBe(100);
    expect(report.apiCallsUsed).toBe(3);
    expect(report.license.spdxId).toBe('MIT');
  });

  it('isolates empty repo (409) errors without crashing the entire report', async () => {
    const mockFetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith('/repos/acme/awesome-cli')) return jsonResponse(HEALTHY_REPO);
      if (url.includes('/git/trees/'))
        return jsonResponse({ message: 'Git Repository is empty.' }, 409);
      if (url.endsWith('/readme')) return jsonResponse({ message: 'Not Found' }, 404);
      return new Response(null, { status: 404 });
    });

    const report = await runRepositoryAnalysis({
      input: 'acme/awesome-cli',
      fetchImpl: mockFetch,
    });

    expect(report.warnings.length).toBeGreaterThan(0);
    expect(report.readme.exists).toBe(false);
    expect(report.overall.score).toBeGreaterThanOrEqual(0);
  });

  it('throws typed RATE_LIMITED error on HTTP 403 with remaining=0', async () => {
    const mockFetch = vi.fn(async () =>
      jsonResponse({ message: 'API rate limit exceeded' }, 403, {
        'x-ratelimit-limit': '60',
        'x-ratelimit-remaining': '0',
        'x-ratelimit-reset': String(Math.floor(Date.now() / 1000) + 1200),
      }),
    );

    await expect(
      runRepositoryAnalysis({ input: 'acme/awesome-cli', fetchImpl: mockFetch }),
    ).rejects.toMatchObject({ kind: 'RATE_LIMITED' } satisfies Partial<GitHubApiError>);
  });
});

describe('App UI integration', () => {
  it('validates invalid URLs on landing page and opens static example report', async () => {
    const user = userEvent.setup();
    render(<App />);

    expect(screen.getByRole('heading', { name: /make every repository/i })).toBeInTheDocument();

    const input = screen.getByPlaceholderText('https://github.com/owner/repo');
    await user.type(input, 'https://example.com/not-github');
    await user.click(screen.getByRole('button', { name: /analyze/i }));

    expect(screen.getByRole('alert')).toHaveTextContent(/valid public github url/i);

    await user.click(screen.getByRole('link', { name: /inspect example report/i }));
    expect(await screen.findByText(/static example report/i)).toBeInTheDocument();
    expect(screen.getByText(/example-org\/tiny-task-runner/i)).toBeInTheDocument();
  });

  it('navigates to lazy Compare page and validates duplicate or invalid pairs', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('link', { name: /^compare$/i }));
    expect(
      await screen.findByRole('heading', { name: /compare two repositories/i }),
    ).toBeInTheDocument();

    await user.type(screen.getByLabelText(/repository a/i), 'vitejs/vite');
    await user.type(screen.getByLabelText(/repository b/i), 'vitejs/vite');
    await user.click(screen.getByRole('button', { name: /compare repositories/i }));

    expect(screen.getByRole('alert')).toHaveTextContent(/two different repositories/i);
  });
});
