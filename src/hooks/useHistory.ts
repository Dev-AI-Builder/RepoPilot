import { useCallback, useState } from 'react';
import type { AnalysisReport } from '../types/analysis';
import type { HistoryEntry } from '../types/history';
import {
  clearStoredHistory,
  getStoredHistory,
  isHistoryEnabled,
  saveHistoryEntry,
  setHistoryEnabled as persistHistoryEnabled,
} from '../services/storage/storage';

export function useHistory() {
  const [enabled, setEnabledState] = useState<boolean>(() => isHistoryEnabled());
  const [entries, setEntries] = useState<HistoryEntry[]>(() => getStoredHistory());

  const recordReport = useCallback((report: AnalysisReport) => {
    if (report.isExample) return;
    if (!isHistoryEnabled()) return;
    const categoryScores = report.categories.reduce(
      (acc, cat) => {
        acc[cat.id] = cat.normalizedScore;
        return acc;
      },
      {} as HistoryEntry['categoryScores'],
    );
    const entry: HistoryEntry = {
      owner: report.owner,
      repo: report.repo,
      fullName: report.metadata.full_name,
      analyzedAt: report.analyzedAt,
      score: report.overall.score,
      grade: report.overall.grade,
      language: report.metadata.language,
      categoryScores,
    };
    setEntries(saveHistoryEntry(entry));
  }, []);

  const clearHistory = useCallback(() => {
    clearStoredHistory();
    setEntries([]);
  }, []);

  const toggleEnabled = useCallback((next: boolean) => {
    persistHistoryEnabled(next);
    setEnabledState(next);
    setEntries(next ? getStoredHistory() : []);
  }, []);

  return { enabled, entries, recordReport, clearHistory, toggleEnabled };
}
