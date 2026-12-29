import { ArrowUpRight, HeartHandshake, Shield, Sparkles } from 'lucide-react';
import { Badge } from '../components/ui/Badge';

export function AboutPage() {
  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-12 sm:px-6">
      <Badge variant="accent">About RepoPilot</Badge>
      <h1
        className="mt-3 text-3xl font-extrabold tracking-tight"
        style={{ color: 'var(--text-primary)' }}
      >
        Make Every Repository Better.
      </h1>
      <p className="mt-3 text-base leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
        RepoPilot is an open-source, free-forever GitHub repository health analyzer built for
        beginners, students, indie hackers, and open-source maintainers. Many great projects
        struggle to attract users or contributors simply because they lack a clear README, a license
        file, contribution guides, or clean documentation links.
      </p>

      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        <article className="rp-card rounded-xl p-5">
          <Sparkles className="h-5 w-5" style={{ color: 'var(--accent)' }} aria-hidden="true" />
          <h2 className="mt-3 text-base font-semibold" style={{ color: 'var(--text-primary)' }}>
            No AI API Required
          </h2>
          <p className="mt-1 text-sm" style={{ color: 'var(--text-secondary)' }}>
            Every check is deterministic, explainable, and runs locally in your browser.
          </p>
        </article>
        <article className="rp-card rounded-xl p-5">
          <Shield className="h-5 w-5" style={{ color: 'var(--status-pass)' }} aria-hidden="true" />
          <h2 className="mt-3 text-base font-semibold" style={{ color: 'var(--text-primary)' }}>
            Read-Only &amp; Honest
          </h2>
          <p className="mt-1 text-sm" style={{ color: 'var(--text-secondary)' }}>
            Never modifies your repo, never invents missing data, and labels inconclusive checks
            clearly.
          </p>
        </article>
        <article className="rp-card rounded-xl p-5">
          <HeartHandshake
            className="h-5 w-5"
            style={{ color: 'var(--status-info)' }}
            aria-hidden="true"
          />
          <h2 className="mt-3 text-base font-semibold" style={{ color: 'var(--text-primary)' }}>
            MIT Open Source
          </h2>
          <p className="mt-1 text-sm" style={{ color: 'var(--text-secondary)' }}>
            Easy to inspect, fork, self-host, and extend with new community-defined checks.
          </p>
        </article>
      </div>

      <section className="rp-card mt-8 rounded-2xl p-6">
        <h2 className="text-lg font-bold" style={{ color: 'var(--text-primary)' }}>
          Future Roadmap (post-v1.0.0)
        </h2>
        <ul
          className="mt-3 list-disc space-y-1.5 pl-5 text-sm"
          style={{ color: 'var(--text-secondary)' }}
        >
          <li>Standalone CLI and GitHub Action for automated PR repository-health checks.</li>
          <li>Side-by-side repository comparison and multi-repository dashboards.</li>
          <li>Deeper language-ecosystem checks and community-defined rule packs.</li>
          <li>Optional self-hosted link checker proxy for full non-CORS verification.</li>
        </ul>
        <a
          href="https://github.com/Dev-AI-Builder/RepoPilot"
          target="_blank"
          rel="noopener noreferrer"
          className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold hover:underline"
          style={{ color: 'var(--accent)' }}
        >
          Contribute on GitHub
          <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
        </a>
      </section>
    </div>
  );
}
