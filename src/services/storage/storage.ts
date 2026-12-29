import type { HistoryEntry } from '../../types/history';

const THEME_KEY = 'repopilot:color-scheme';
const HISTORY_KEY = 'repopilot:history';
const HISTORY_ENABLED_KEY = 'repopilot:history-enabled';
const MAX_HISTORY_ENTRIES = 20;

export type ThemeOverride = 'light' | 'dark' | null;

export function getStoredThemeOverride(): ThemeOverride {
  try {
    const raw = window.localStorage.getItem(THEME_KEY);
    return raw === 'light' || raw === 'dark' ? raw : null;
  } catch {
    return null;
  }
}

export function setStoredThemeOverride(value: ThemeOverride): void {
  try {
    if (value === null) {
      window.localStorage.removeItem(THEME_KEY);
    } else {
      window.localStorage.setItem(THEME_KEY, value);
    }
  } catch {
    // Ignore storage errors (private mode / blocked storage)
  }
}

export function isHistoryEnabled(): boolean {
  try {
    const raw = window.localStorage.getItem(HISTORY_ENABLED_KEY);
    return raw === null ? true : raw === 'true';
  } catch {
    return false;
  }
}

export function setHistoryEnabled(enabled: boolean): void {
  try {
    window.localStorage.setItem(HISTORY_ENABLED_KEY, String(enabled));
    if (!enabled) {
      window.localStorage.removeItem(HISTORY_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

function isValidHistoryEntry(item: unknown): item is HistoryEntry {
  if (!item || typeof item !== 'object') return false;
  const candidate = item as Partial<HistoryEntry>;
  return (
    typeof candidate.owner === 'string' &&
    typeof candidate.repo === 'string' &&
    typeof candidate.fullName === 'string' &&
    typeof candidate.analyzedAt === 'string' &&
    typeof candidate.score === 'number' &&
    typeof candidate.grade === 'string' &&
    candidate.categoryScores !== null &&
    typeof candidate.categoryScores === 'object'
  );
}

export function getStoredHistory(): HistoryEntry[] {
  if (!isHistoryEnabled()) return [];
  try {
    const raw = window.localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isValidHistoryEntry).slice(0, MAX_HISTORY_ENTRIES);
  } catch {
    return [];
  }
}

export function saveHistoryEntry(entry: HistoryEntry): HistoryEntry[] {
  if (!isHistoryEnabled()) return [];
  const current = getStoredHistory();
  const deduped = current.filter(
    (item) => item.fullName.toLowerCase() !== entry.fullName.toLowerCase(),
  );
  const next = [entry, ...deduped].slice(0, MAX_HISTORY_ENTRIES);
  try {
    window.localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
  } catch {
    // Ignore quota errors
  }
  return next;
}

export function clearStoredHistory(): void {
  try {
    window.localStorage.removeItem(HISTORY_KEY);
  } catch {
    // Ignore storage errors
  }
}

export const STORAGE_KEYS = {
  THEME_KEY,
  HISTORY_KEY,
  HISTORY_ENABLED_KEY,
} as const;
