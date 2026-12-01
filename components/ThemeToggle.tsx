'use client';

import { useTheme } from '@/components/theme-provider';
import { useEffect, useState } from 'react';
import { Sun, Moon } from 'lucide-react';

// Full Light/Dark/System choice lives in Settings; this is just a quick flip.
export default function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  const isDark = mounted && resolvedTheme === 'dark';

  return (
    <button
      aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
      onClick={() => setTheme(isDark ? 'light' : 'dark')}
      className="p-1.5 rounded-md text-muted-foreground hover:text-foreground transition-colors"
    >
      {isDark ? <Moon className="w-[18px] h-[18px]" /> : <Sun className="w-[18px] h-[18px]" />}
    </button>
  );
}
