import type { CategoryId } from './analysis';

export interface HistoryEntry {
  owner: string;
  repo: string;
  fullName: string;
  analyzedAt: string;
  score: number;
  grade: string;
  language: string | null;
  categoryScores: Record<CategoryId, number | null>;
}
