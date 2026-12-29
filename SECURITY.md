# Security Policy

## Supported Versions

| Version | Supported |
| ------- | --------- |
| 1.x     | Yes       |

## Reporting a Vulnerability

Please **do not** disclose security vulnerabilities in public GitHub issues.

Report vulnerabilities privately using GitHub Private Vulnerability Reporting (**Security → Advisories → Report a vulnerability**). Include reproduction steps, affected files or routes, and potential impact. We aim to acknowledge valid reports within 72 hours.

## Security Design Notes

- Strictly client-side and read-only.
- Validates GitHub URLs and rejects arbitrary hosts/schemes.
- Never uses `eval`, `dangerouslySetInnerHTML`, or untrusted HTML rendering.
- Escapes all repository values in printable HTML exports.
