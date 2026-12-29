import { CATEGORY_DEFINITIONS } from '../features/scoring/scoreEngine';
import { Badge } from '../components/ui/Badge';

export function DocsPage() {
  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-12 sm:px-6">
      <Badge variant="accent">Documentation</Badge>
      <h1
        className="mt-3 text-3xl font-extrabold tracking-tight"
        style={{ color: 'var(--text-primary)' }}
      >
        Scoring Rubric &amp; Methodology
      </h1>
      <p className="mt-3 text-base leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
        RepoPilot uses a deterministic 100-point rubric. Every rule, point weight, and deduction is
        openly documented and visible in each report.
      </p>

      <section className="rp-card mt-8 overflow-x-auto rounded-2xl">
        <table className="w-full border-collapse text-left text-sm">
          <thead style={{ backgroundColor: 'var(--bg-elevated)', color: 'var(--text-secondary)' }}>
            <tr>
              <th className="px-5 py-3.5 font-semibold">Category</th>
              <th className="px-5 py-3.5 font-semibold">Weight</th>
              <th className="px-5 py-3.5 font-semibold">What is evaluated</th>
            </tr>
          </thead>
          <tbody>
            {CATEGORY_DEFINITIONS.map((cat) => (
              <tr key={cat.id} className="border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                <td
                  className="px-5 py-3.5 font-semibold whitespace-nowrap"
                  style={{ color: 'var(--text-primary)' }}
                >
                  {cat.label}
                </td>
                <td
                  className="px-5 py-3.5 font-mono font-semibold"
                  style={{ color: 'var(--accent)' }}
                >
                  {cat.weight} pts
                </td>
                <td className="px-5 py-3.5" style={{ color: 'var(--text-secondary)' }}>
                  {cat.description}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="rp-card mt-6 rounded-2xl p-6">
        <h2 className="text-lg font-bold" style={{ color: 'var(--text-primary)' }}>
          Fair Normalization Formula
        </h2>
        <p className="mt-2 text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
          Not every rule applies to every repository (for example, <code>.gitignore</code> on a
          docs-only repo, activity checks on an archived repo, or CORS-blocked external links).
          Excluded checks (<code>not_applicable</code> and <code>inconclusive</code>) are removed
          from the denominator:
        </p>
        <pre
          className="mt-4 overflow-x-auto rounded-xl border p-4 font-mono text-xs sm:text-sm"
          style={{
            backgroundColor: 'var(--bg-code)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-primary)',
          }}
        >
          {`Normalized Score = round((earnedPoints / applicableMaxPoints) × 100)`}
        </pre>
      </section>

      <section className="rp-card mt-6 rounded-2xl p-6">
        <h2 className="text-lg font-bold" style={{ color: 'var(--text-primary)' }}>
          Important Limitations
        </h2>
        <ul
          className="mt-3 list-disc space-y-2 pl-5 text-sm"
          style={{ color: 'var(--text-secondary)' }}
        >
          <li>
            <strong>External link checking &amp; CORS:</strong> Because RepoPilot runs purely in
            your browser without a proxy, many external domains block cross-origin HEAD requests.
            Those links are honestly labeled <strong>Inconclusive</strong> rather than falsely
            marked broken.
          </li>
          <li>
            <strong>GitHub API rate limit:</strong> Unauthenticated requests are capped at 60
            requests/hour per IP address by GitHub. RepoPilot uses only 3–4 calls per repository and
            caches results in memory for 10 minutes.
          </li>
          <li>
            <strong>Large repositories:</strong> If GitHub sets <code>truncated: true</code> on a
            recursive file tree, deeper file and internal link checks are marked inconclusive.
          </li>
          <li>
            <strong>Health ≠ Security:</strong> A high RepoPilot score reflects clear project
            hygiene and documentation, not code correctness, performance, or vulnerability status.
          </li>
        </ul>
      </section>
    </div>
  );
}
