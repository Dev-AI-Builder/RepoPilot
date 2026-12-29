import type { CategoryId, CategoryScore, CheckResult } from '../../types/analysis';

export interface CategoryMeta {
  id: CategoryId;
  label: string;
  description: string;
  weight: number;
}

export const CATEGORY_DEFINITIONS: CategoryMeta[] = [
  {
    id: 'documentation',
    label: 'Documentation',
    description:
      'README presence, introduction, setup, usage, features, visuals, and heading structure.',
    weight: 25,
  },
  {
    id: 'structure',
    label: 'Project Structure',
    description:
      '.gitignore, root layout, changelog, and security policy (archetype- and size-aware).',
    weight: 20,
  },
  {
    id: 'licensing',
    label: 'Licensing',
    description:
      'Dedicated license file and recognized SPDX identifier without auto-assigning terms.',
    weight: 15,
  },
  {
    id: 'metadata',
    label: 'Repository Metadata',
    description: 'Description, topics, homepage URL, and recent activity (skipped if archived).',
    weight: 15,
  },
  {
    id: 'contribution',
    label: 'Contribution Readiness',
    description: 'Contributing guide, code of conduct, issue templates, and PR template.',
    weight: 15,
  },
  {
    id: 'links',
    label: 'Link Health',
    description: 'URL safety, internal tree/anchor resolution, and CORS-aware external probes.',
    weight: 10,
  },
];

export function scoreToGrade(score: number): string {
  if (score >= 93) return 'A';
  if (score >= 86) return 'A-';
  if (score >= 80) return 'B+';
  if (score >= 73) return 'B';
  if (score >= 65) return 'C+';
  if (score >= 55) return 'C';
  if (score >= 40) return 'D';
  return 'F';
}

function emptyCounts() {
  return { pass: 0, warn: 0, fail: 0, inconclusive: 0, not_applicable: 0 };
}

export function calculateScores(checks: CheckResult[]): {
  categories: CategoryScore[];
  overall: {
    score: number;
    grade: string;
    earnedPoints: number;
    applicableMax: number;
    totalMax: number;
    confidence: 'high' | 'medium' | 'partial';
    counts: ReturnType<typeof emptyCounts>;
  };
} {
  const categories: CategoryScore[] = CATEGORY_DEFINITIONS.map((meta) => {
    const items = checks.filter((c) => c.category === meta.id);
    const counts = emptyCounts();
    let earnedPoints = 0;
    let applicableMax = 0;

    for (const item of items) {
      counts[item.status] += 1;
      if (item.status !== 'not_applicable' && item.status !== 'inconclusive') {
        applicableMax += item.maxPoints;
        earnedPoints += item.earnedPoints;
      }
    }

    const normalizedScore =
      applicableMax > 0 ? Math.round((earnedPoints / applicableMax) * 100) : null;

    return {
      id: meta.id,
      label: meta.label,
      description: meta.description,
      weight: meta.weight,
      applicableMax,
      earnedPoints,
      normalizedScore,
      counts,
    };
  });

  const overallCounts = emptyCounts();
  let earnedPoints = 0;
  let applicableMax = 0;
  let totalMax = 0;

  for (const check of checks) {
    overallCounts[check.status] += 1;
    totalMax += check.maxPoints;
    if (check.status !== 'not_applicable' && check.status !== 'inconclusive') {
      applicableMax += check.maxPoints;
      earnedPoints += check.earnedPoints;
    }
  }

  const score = applicableMax > 0 ? Math.round((earnedPoints / applicableMax) * 100) : 0;
  const inconclusiveRatio =
    totalMax > 0 ? overallCounts.inconclusive / Math.max(1, checks.length) : 0;
  const confidence: 'high' | 'medium' | 'partial' =
    overallCounts.inconclusive === 0 ? 'high' : inconclusiveRatio <= 0.2 ? 'medium' : 'partial';

  return {
    categories,
    overall: {
      score,
      grade: scoreToGrade(score),
      earnedPoints,
      applicableMax,
      totalMax,
      confidence,
      counts: overallCounts,
    },
  };
}
