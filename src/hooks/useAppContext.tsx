import { createContext, useContext, useState, useCallback, type ReactNode } from 'react';
import type { AnalysisReport } from '../types/analysis';
import { EXAMPLE_REPORT } from '../features/example/exampleReport';
import { useHistory } from './useHistory';
import type { HistoryEntry } from '../types/history';

interface AppContextValue {
  currentReport: AnalysisReport | null;
  setReport: (report: AnalysisReport) => void;
  getReportForRepo: (owner: string, repo: string) => AnalysisReport | null;
  history: HistoryEntry[];
  historyEnabled: boolean;
  clearHistory: () => void;
  setHistoryEnabled: (enabled: boolean) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [reports, setReports] = useState<Map<string, AnalysisReport>>(
    () =>
      new Map([[`${EXAMPLE_REPORT.owner}/${EXAMPLE_REPORT.repo}`.toLowerCase(), EXAMPLE_REPORT]]),
  );
  const [currentReport, setCurrentReport] = useState<AnalysisReport | null>(null);
  const { enabled, entries, recordReport, clearHistory, toggleEnabled } = useHistory();

  const setReport = useCallback(
    (report: AnalysisReport) => {
      const key = `${report.owner}/${report.repo}`.toLowerCase();
      setReports((prev) => {
        const next = new Map(prev);
        next.set(key, report);
        return next;
      });
      setCurrentReport(report);
      recordReport(report);
    },
    [recordReport],
  );

  const getReportForRepo = useCallback(
    (owner: string, repo: string) => {
      const key = `${owner}/${repo}`.toLowerCase();
      return reports.get(key) ?? null;
    },
    [reports],
  );

  return (
    <AppContext.Provider
      value={{
        currentReport,
        setReport,
        getReportForRepo,
        history: entries,
        historyEnabled: enabled,
        clearHistory,
        setHistoryEnabled: toggleEnabled,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAppContext(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useAppContext must be used inside AppProvider');
  return ctx;
}
