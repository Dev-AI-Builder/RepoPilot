import type { GitHubRepo, RateLimitInfo } from './github';

export type CheckStatus = 'pass' | 'warn' | 'fail' | 'inconclusive' | 'not_applicable';

export type CategoryId =
  'documentation' | 'structure' | 'licensing' | 'metadata' | 'contribution' | 'links';

export type ProjectArchetype =
  'javascript' | 'python' | 'rust' | 'go' | 'java' | 'dotnet' | 'docs' | 'web-static' | 'generic';

export type Priority = 'high' | 'medium' | 'low';

export interface CheckResult {
  id: string;
  category: CategoryId;
  title: string;
  status: CheckStatus;
  maxPoints: number;
  earnedPoints: number;
  summary: string;
  reason: string;
  evidence?: string;
  docUrl?: string;
}

export interface CategoryScore {
  id: CategoryId;
  label: string;
  description: string;
  weight: number;
  applicableMax: number;
  earnedPoints: number;
  normalizedScore: number | null;
  counts: {
    pass: number;
    warn: number;
    fail: number;
    inconclusive: number;
    not_applicable: number;
  };
}

export interface TemplateItem {
  id: string;
  filename: string;
  title: string;
  description: string;
  content: string;
}

export interface Recommendation {
  id: string;
  checkId: string;
  category: CategoryId;
  priority: Priority;
  title: string;
  problem: string;
  whyItMatters: string;
  solution: string;
  docUrl?: string;
  templateId?: string;
}

export interface ExtractedLink {
  raw: string;
  text: string;
  sourceFile: string;
  line: number;
  kind: 'external' | 'internal' | 'anchor' | 'mailto' | 'malformed' | 'unsafe';
  status: CheckStatus;
  detail: string;
  httpStatus?: number;
}

export interface StructureSummary {
  archetype: ProjectArchetype;
  archetypeLabel: string;
  totalFiles: number;
  totalDirectories: number;
  topLevelEntries: string[];
  truncated: boolean;
  detectedFiles: Record<string, string | null>;
}

export interface ReadmeSummary {
  exists: boolean;
  path: string | null;
  byteSize: number;
  headingCount: number;
  headings: string[];
  detectedSections: string[];
  missingSections: string[];
  hasBadges: boolean;
  hasCodeBlocks: boolean;
  hasImages: boolean;
}

export interface LicenseSummary {
  status: 'recognized' | 'ambiguous' | 'missing' | 'unavailable';
  spdxId: string | null;
  name: string | null;
  filePath: string | null;
  source: 'github-api' | 'heuristic' | 'none';
  note: string;
}

export interface LinkSummary {
  total: number;
  checkedExternal: number;
  skippedExternal: number;
  passed: number;
  failed: number;
  inconclusive: number;
  malformed: number;
  links: ExtractedLink[];
}

export interface AnalysisReport {
  id: string;
  owner: string;
  repo: string;
  repoUrl: string;
  analyzedAt: string;
  isExample?: boolean;
  metadata: GitHubRepo;
  structure: StructureSummary;
  readme: ReadmeSummary;
  license: LicenseSummary;
  links: LinkSummary;
  checks: CheckResult[];
  categories: CategoryScore[];
  overall: {
    score: number;
    grade: string;
    earnedPoints: number;
    applicableMax: number;
    totalMax: number;
    confidence: 'high' | 'medium' | 'partial';
    counts: {
      pass: number;
      warn: number;
      fail: number;
      inconclusive: number;
      not_applicable: number;
    };
  };
  recommendations: Recommendation[];
  warnings: string[];
  rateLimit: RateLimitInfo | null;
  apiCallsUsed: number;
}

export type AnalysisStageId =
  'validate' | 'metadata' | 'tree' | 'readme' | 'license' | 'analyzers' | 'links' | 'score';

export interface AnalysisProgressStep {
  id: AnalysisStageId;
  label: string;
  status: 'pending' | 'running' | 'done' | 'warning' | 'error';
  detail?: string;
}
