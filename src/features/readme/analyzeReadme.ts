import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkGfm from 'remark-gfm';
import type { Root, Heading, Image, Code, Link, PhrasingContent, Node } from 'mdast';
import type { CheckResult, ReadmeSummary } from '../../types/analysis';

const SECTION_PATTERNS: Record<string, RegExp> = {
  installation: /\b(install|installation|setup|getting started|quick\s*start|prerequisites)\b/i,
  usage: /\b(usage|examples?|how to use|running|run locally|demo|api|commands?)\b/i,
  features: /\b(features?|highlights?|what it does|capabilities|why)\b/i,
  contributing: /\b(contribut(e|ing|ors?)|development|pull requests?)\b/i,
  license: /\blicen[cs]e\b/i,
  documentation: /\b(docs?|documentation|guide|reference|architecture|faq)\b/i,
};

function extractPlainText(nodes: PhrasingContent[] | Node[]): string {
  return nodes
    .map((node) => {
      if ('value' in node && typeof node.value === 'string') return node.value;
      if ('alt' in node && typeof node.alt === 'string') return node.alt;
      if ('children' in node && Array.isArray(node.children)) {
        return extractPlainText(node.children as Node[]);
      }
      return '';
    })
    .join('')
    .trim();
}

function walkTree(node: Node, visit: (current: Node) => void): void {
  visit(node);
  if ('children' in node && Array.isArray(node.children)) {
    for (const child of node.children as Node[]) {
      walkTree(child, visit);
    }
  }
}

export interface ParsedReadmeData {
  ast: Root;
  summary: ReadmeSummary;
  hasContributingSection: boolean;
  hasLicenseMention: boolean;
  hasDocsLink: boolean;
  hasDemoOrScreenshot: boolean;
  hasIntroParagraph: boolean;
  headingOrderIssues: number;
}

export function parseMarkdownAst(markdown: string): Root {
  return unified().use(remarkParse).use(remarkGfm).parse(markdown) as Root;
}

export function analyzeReadme(
  exists: boolean,
  path: string | null,
  markdown: string,
  byteSize: number,
): {
  summary: ReadmeSummary;
  checks: CheckResult[];
  hasContributingSection: boolean;
  ast: Root | null;
} {
  if (!exists) {
    const summary: ReadmeSummary = {
      exists: false,
      path: null,
      byteSize: 0,
      headingCount: 0,
      headings: [],
      detectedSections: [],
      missingSections: Object.keys(SECTION_PATTERNS),
      hasBadges: false,
      hasCodeBlocks: false,
      hasImages: false,
    };

    const checks: CheckResult[] = [
      {
        id: 'readme-exists',
        category: 'documentation',
        title: 'README file present',
        status: 'fail',
        maxPoints: 6,
        earnedPoints: 0,
        summary: 'No README file found.',
        reason:
          'The README is the front door of your repository. Without it, visitors lack basic context.',
        docUrl:
          'https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-readmes',
      },
      {
        id: 'readme-intro',
        category: 'documentation',
        title: 'Project introduction',
        status: 'fail',
        maxPoints: 4,
        earnedPoints: 0,
        summary: 'Missing README introduction.',
        reason: 'Add a short paragraph explaining what the project does and who it is for.',
      },
      {
        id: 'readme-install',
        category: 'documentation',
        title: 'Installation instructions',
        status: 'fail',
        maxPoints: 4,
        earnedPoints: 0,
        summary: 'No installation instructions found.',
        reason: 'Users need clear setup steps to try or run the project.',
      },
      {
        id: 'readme-usage',
        category: 'documentation',
        title: 'Usage examples',
        status: 'fail',
        maxPoints: 4,
        earnedPoints: 0,
        summary: 'No usage section or code examples found.',
        reason: 'Concrete usage examples help developers succeed quickly.',
      },
      {
        id: 'readme-features',
        category: 'documentation',
        title: 'Feature overview',
        status: 'warn',
        maxPoints: 2,
        earnedPoints: 0,
        summary: 'No feature overview found.',
        reason: 'Summarizing key features communicates value without reading source code.',
      },
      {
        id: 'readme-visuals',
        category: 'documentation',
        title: 'Screenshots or demo links',
        status: 'warn',
        maxPoints: 2,
        earnedPoints: 0,
        summary: 'No screenshots or live demo link found.',
        reason:
          'Visual previews or live demo links help users understand apps and UIs immediately.',
      },
      {
        id: 'readme-structure',
        category: 'documentation',
        title: 'README structure & clarity',
        status: 'fail',
        maxPoints: 3,
        earnedPoints: 0,
        summary: 'README is missing.',
        reason:
          'Organize README content with clear Markdown headings instead of long undifferentiated text.',
      },
    ];

    return { summary, checks, hasContributingSection: false, ast: null };
  }

  const ast = parseMarkdownAst(markdown);
  const headings: string[] = [];
  const headingDepths: number[] = [];
  let hasImages = false;
  let hasBadges = false;
  let hasCodeBlocks = false;
  let hasDemoOrLiveLink = false;
  let hasDocsLink = false;

  walkTree(ast, (node) => {
    if (node.type === 'heading') {
      const h = node as Heading;
      const text = extractPlainText(h.children);
      if (text) {
        headings.push(text);
        headingDepths.push(h.depth);
      }
    } else if (node.type === 'image') {
      const img = node as Image;
      const url = img.url.toLowerCase();
      if (url.includes('shields.io') || url.includes('badgen.net') || url.includes('badge')) {
        hasBadges = true;
      } else {
        hasImages = true;
      }
    } else if (node.type === 'code') {
      const code = node as Code;
      if (code.value.trim().length > 0) hasCodeBlocks = true;
    } else if (node.type === 'link') {
      const link = node as Link;
      const label = extractPlainText(link.children).toLowerCase();
      const target = link.url.toLowerCase();
      if (/\b(demo|live|preview|playground|website|app)\b/.test(label)) {
        hasDemoOrLiveLink = true;
      }
      if (
        /\b(docs?|documentation|wiki|guide|api reference)\b/.test(label) ||
        target.includes('/docs')
      ) {
        hasDocsLink = true;
      }
    } else if (node.type === 'html' && 'value' in node && typeof node.value === 'string') {
      // Detect HTML <img> screenshots/demos purely via static string inspection (never rendered!)
      if (/<img\b/i.test(node.value)) {
        if (/shields\.io|badgen\.net|badge/i.test(node.value)) {
          hasBadges = true;
        } else {
          hasImages = true;
        }
      }
    }
  });

  // Check if there is meaningful introductory prose before the second heading
  let hasIntroParagraph = false;
  for (const child of ast.children) {
    if (child.type === 'heading' && child.depth >= 2) break;
    if (child.type === 'paragraph') {
      const text = extractPlainText(child.children);
      // Exclude badge-only lines
      if (text.replace(/\[.*?\]/g, '').trim().length >= 25) {
        hasIntroParagraph = true;
        break;
      }
    }
  }

  const detectedSections: string[] = [];
  const missingSections: string[] = [];
  const combinedHeadingText = headings.join('\n');

  for (const [section, regex] of Object.entries(SECTION_PATTERNS)) {
    if (regex.test(combinedHeadingText)) {
      detectedSections.push(section);
    } else {
      missingSections.push(section);
    }
  }

  const hasInstall =
    detectedSections.includes('installation') ||
    /\b(npm|pnpm|yarn|pip|cargo|go)\s+(install|add|get)\b/i.test(markdown);
  const hasUsage = detectedSections.includes('usage') || (hasCodeBlocks && headings.length >= 2);
  const hasFeatures = detectedSections.includes('features');
  const hasContributingSection = detectedSections.includes('contributing');
  const hasLicenseMention =
    detectedSections.includes('license') ||
    /\b(mit|apache|gpl|bsd|isc|mpl)\s+licen[cs]e\b/i.test(markdown);
  const hasVisuals = hasImages || hasDemoOrLiveLink;

  // Evaluate heading hierarchy (no sudden jumps like H1 -> H4)
  let headingOrderIssues = 0;
  for (let i = 1; i < headingDepths.length; i++) {
    const prev = headingDepths[i - 1] ?? 1;
    const curr = headingDepths[i] ?? 1;
    if (curr > prev + 1) headingOrderIssues++;
  }

  const summary: ReadmeSummary = {
    exists: true,
    path,
    byteSize,
    headingCount: headings.length,
    headings,
    detectedSections,
    missingSections,
    hasBadges,
    hasCodeBlocks,
    hasImages,
  };

  const checks: CheckResult[] = [
    {
      id: 'readme-exists',
      category: 'documentation',
      title: 'README file present',
      status: 'pass',
      maxPoints: 6,
      earnedPoints: 6,
      summary: `Found ${path ?? 'README.md'}.`,
      reason: 'A README is present at the repository root or docs folder.',
      evidence: `${headings.length} heading${headings.length === 1 ? '' : 's'} detected`,
    },
    hasIntroParagraph
      ? {
          id: 'readme-intro',
          category: 'documentation',
          title: 'Project introduction',
          status: 'pass',
          maxPoints: 4,
          earnedPoints: 4,
          summary: 'Clear introductory summary appears near the top of the README.',
          reason: 'Visitors can quickly understand the project purpose without scrolling.',
        }
      : {
          id: 'readme-intro',
          category: 'documentation',
          title: 'Project introduction',
          status: 'warn',
          maxPoints: 4,
          earnedPoints: 1,
          summary: 'Opening introduction is missing or very brief.',
          reason:
            'Add 1–3 concise sentences near the top explaining what the project solves and who it helps.',
        },
    hasInstall
      ? {
          id: 'readme-install',
          category: 'documentation',
          title: 'Installation instructions',
          status: 'pass',
          maxPoints: 4,
          earnedPoints: 4,
          summary: detectedSections.includes('installation')
            ? 'Dedicated installation/setup section found.'
            : 'Install command detected in README.',
          reason: 'Clear setup instructions help users get started with minimal friction.',
        }
      : {
          id: 'readme-install',
          category: 'documentation',
          title: 'Installation instructions',
          status: 'fail',
          maxPoints: 4,
          earnedPoints: 0,
          summary: 'No installation or setup instructions detected.',
          reason: 'Explain prerequisites and exact install steps so readers can run the project.',
        },
    hasUsage
      ? {
          id: 'readme-usage',
          category: 'documentation',
          title: 'Usage examples',
          status: 'pass',
          maxPoints: 4,
          earnedPoints: 4,
          summary: detectedSections.includes('usage')
            ? 'Usage section detected.'
            : 'Runnable code examples found in README.',
          reason: 'Examples show real-world usage faster than prose alone.',
          evidence: hasCodeBlocks ? 'Includes fenced code blocks' : undefined,
        }
      : {
          id: 'readme-usage',
          category: 'documentation',
          title: 'Usage examples',
          status: 'fail',
          maxPoints: 4,
          earnedPoints: 0,
          summary: 'No usage section or code examples detected.',
          reason: 'Add a quick example showing typical input, command, or output.',
        },
    hasFeatures
      ? {
          id: 'readme-features',
          category: 'documentation',
          title: 'Feature overview',
          status: 'pass',
          maxPoints: 2,
          earnedPoints: 2,
          summary: 'Feature highlights section detected.',
          reason: 'Listing core capabilities makes scanning easier for potential users.',
        }
      : {
          id: 'readme-features',
          category: 'documentation',
          title: 'Feature overview',
          status: 'warn',
          maxPoints: 2,
          earnedPoints: 0,
          summary: 'No dedicated Features section detected.',
          reason: 'A short bullet list of key features helps readers evaluate the project quickly.',
        },
    hasVisuals
      ? {
          id: 'readme-visuals',
          category: 'documentation',
          title: 'Screenshots or demo links',
          status: 'pass',
          maxPoints: 2,
          earnedPoints: 2,
          summary:
            hasImages && hasDemoOrLiveLink
              ? 'Both visual media and demo links detected.'
              : hasImages
                ? 'Visual preview/screenshot detected.'
                : 'Live demo or preview link detected.',
          reason: 'Visuals and demos improve comprehension and trust.',
        }
      : {
          id: 'readme-visuals',
          category: 'documentation',
          title: 'Screenshots or demo links',
          status: 'warn',
          maxPoints: 2,
          earnedPoints: 1,
          summary: 'No screenshots or demo link detected (helpful but optional for libraries).',
          reason: 'Adding a screenshot, GIF, or terminal snippet makes the README more engaging.',
        },
    headings.length >= 3 &&
    headingOrderIssues === 0 &&
    (hasLicenseMention || hasDocsLink || hasContributingSection)
      ? {
          id: 'readme-structure',
          category: 'documentation',
          title: 'README structure & clarity',
          status: 'pass',
          maxPoints: 3,
          earnedPoints: 3,
          summary: `Well-structured README (${headings.length} headings, clean hierarchy).`,
          reason: 'Structured headings, links, and license/docs notes beat sheer word count.',
          evidence: [
            hasLicenseMention ? 'License mentioned' : null,
            hasDocsLink ? 'Docs linked' : null,
            hasContributingSection ? 'Contributing noted' : null,
          ]
            .filter(Boolean)
            .join(' · '),
        }
      : headings.length >= 2
        ? {
            id: 'readme-structure',
            category: 'documentation',
            title: 'README structure & clarity',
            status: 'warn',
            maxPoints: 3,
            earnedPoints: 2,
            summary:
              headingOrderIssues > 0
                ? `Heading hierarchy skips levels (${headingOrderIssues} jump${headingOrderIssues === 1 ? '' : 's'}).`
                : 'Basic structure exists; adding license or docs links would make it more complete.',
            reason:
              'Consistent heading levels (H1 → H2 → H3) improve readability and accessibility.',
          }
        : {
            id: 'readme-structure',
            category: 'documentation',
            title: 'README structure & clarity',
            status: 'fail',
            maxPoints: 3,
            earnedPoints: 0,
            summary: 'README lacks clear section headings.',
            reason:
              'Short READMEs can still score well when organized into clear headings rather than a single block of text.',
          },
  ];

  return { summary, checks, hasContributingSection, ast };
}
