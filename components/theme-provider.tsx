'use client';

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { selectColorMode, setColorMode, type ColorMode } from '@/store/slices/preferencesSlice';

type ThemeValue = {
  /** The user's choice: light, dark or follow the device. */
  theme: ColorMode;
  /** What is actually shown right now. */
  resolvedTheme: 'light' | 'dark';
  setTheme: (theme: ColorMode) => void;
};

const ThemeContext = createContext<ThemeValue>({ theme: 'system', resolvedTheme: 'light', setTheme: () => {} });

/**
 * Light/dark mode from the signed-in user's saved preferences (no browser storage).
 * Signed-out visitors follow their device. The inline script in the root layout sets the first paint.
 */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const dispatch = useAppDispatch();
  const theme = useAppSelector(selectColorMode);
  const [systemDark, setSystemDark] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    setSystemDark(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const resolvedTheme = theme === 'system' ? (systemDark ? 'dark' : 'light') : theme;

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', resolvedTheme === 'dark');
    root.style.colorScheme = resolvedTheme;
  }, [resolvedTheme]);

  return (
    <ThemeContext.Provider value={{ theme, resolvedTheme, setTheme: (t) => dispatch(setColorMode(t)) }}>
      {children}
    </ThemeContext.Provider>
  );
}

export const useTheme = () => useContext(ThemeContext);
