import { useCallback, useEffect, useMemo, useState } from 'react';
import { ThemeContext } from './theme-context';
import { readStorage, writeStorage, STORAGE_KEYS } from '../lib/storage';

const VALID_THEMES = ['dark', 'light', 'system'];

function resolveTheme(theme) {
  if (theme === 'system') {
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches
      ? 'light'
      : 'dark';
  }
  return theme === 'light' ? 'light' : 'dark';
}

function getInitialTheme() {
  const stored = readStorage(STORAGE_KEYS.theme, 'dark');
  return VALID_THEMES.includes(stored) ? stored : 'dark';
}

export function ThemeProvider({ children }) {
  const [theme, setThemeState] = useState(getInitialTheme);
  const [systemTheme, setSystemTheme] = useState(() => resolveTheme('system'));

  const resolvedTheme = theme === 'system' ? systemTheme : theme;

  useEffect(() => {
    if (!window.matchMedia) return undefined;
    const query = window.matchMedia('(prefers-color-scheme: light)');
    const handleChange = (event) => setSystemTheme(event.matches ? 'light' : 'dark');
    query.addEventListener('change', handleChange);
    return () => query.removeEventListener('change', handleChange);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = resolvedTheme;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', resolvedTheme === 'light' ? '#F4F7FB' : '#0B1326');
  }, [resolvedTheme]);

  const setTheme = useCallback((nextTheme) => {
    const safe = VALID_THEMES.includes(nextTheme) ? nextTheme : 'dark';
    setThemeState(safe);
    writeStorage(STORAGE_KEYS.theme, safe);
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme(resolvedTheme === 'dark' ? 'light' : 'dark');
  }, [resolvedTheme, setTheme]);

  const value = useMemo(
    () => ({ theme, resolvedTheme, setTheme, toggleTheme }),
    [theme, resolvedTheme, setTheme, toggleTheme],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
