import { useCallback, useEffect, useState } from 'react';
import {
  getStoredThemeOverride,
  setStoredThemeOverride,
  STORAGE_KEYS,
  type ThemeOverride,
} from '../services/storage/storage';

function getSystemScheme(): 'light' | 'dark' {
  if (typeof window === 'undefined' || !window.matchMedia) return 'dark';
  return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
}

function applyScheme(override: ThemeOverride): 'light' | 'dark' {
  const resolved = override ?? getSystemScheme();
  const meta = document.querySelector('meta[name="color-scheme"]');
  if (meta) {
    meta.setAttribute('content', override ?? 'dark light');
  }
  document.documentElement.dataset.resolvedTheme = resolved;
  return resolved;
}

export function useTheme() {
  const [override, setOverride] = useState<ThemeOverride>(() => getStoredThemeOverride());
  const [resolved, setResolved] = useState<'light' | 'dark'>(() =>
    typeof document === 'undefined' ? 'dark' : (getStoredThemeOverride() ?? getSystemScheme()),
  );

  useEffect(() => {
    setResolved(applyScheme(override));
  }, [override]);

  useEffect(() => {
    const media = window.matchMedia?.('(prefers-color-scheme: light)');
    const onSystemChange = () => {
      if (getStoredThemeOverride() === null) {
        setResolved(applyScheme(null));
      }
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key === STORAGE_KEYS.THEME_KEY) {
        const next = getStoredThemeOverride();
        setOverride(next);
        setResolved(applyScheme(next));
      }
    };

    media?.addEventListener('change', onSystemChange);
    window.addEventListener('storage', onStorage);
    return () => {
      media?.removeEventListener('change', onSystemChange);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  // Two-state toggle per Modern Web Guidance: invert current rendered scheme;
  // remove stored override when returning to current system preference.
  const toggleTheme = useCallback(() => {
    const currentRendered = override ?? getSystemScheme();
    const target: 'light' | 'dark' = currentRendered === 'dark' ? 'light' : 'dark';
    const nextOverride: ThemeOverride = target === getSystemScheme() ? null : target;
    setStoredThemeOverride(nextOverride);
    setOverride(nextOverride);
    setResolved(applyScheme(nextOverride));
  }, [override]);

  return { override, resolved, toggleTheme };
}
