'use client';

import { useEffect, useState } from 'react';
import { TbMoon, TbSun } from 'react-icons/tb';

import {
  applyUserTheme,
  resolveInitialUserTheme,
  USER_THEME_STORAGE_KEY,
  type UserTheme,
} from '@/lib/theme/user-theme';

export function LandingThemeToggle({
  lightLabel,
  darkLabel,
}: {
  lightLabel: string;
  darkLabel: string;
}) {
  const [theme, setTheme] = useState<UserTheme>('light');
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const initialTheme = resolveInitialUserTheme();
    setTheme(initialTheme);
    applyUserTheme(initialTheme);
    setMounted(true);
  }, []);

  const toggleTheme = () => {
    const nextTheme = theme === 'dark' ? 'light' : 'dark';
    setTheme(nextTheme);
    applyUserTheme(nextTheme);
    window.localStorage.setItem(USER_THEME_STORAGE_KEY, nextTheme);
  };

  const currentLabel = theme === 'dark' ? darkLabel : lightLabel;

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-pressed={theme === 'dark'}
      aria-label={currentLabel}
      title={currentLabel}
      className="landing-theme-button"
    >
      <span className="landing-theme-button-icon grid h-7 w-7 place-items-center rounded-full">
        {theme === 'dark' ? <TbMoon className="h-4 w-4" /> : <TbSun className="h-4 w-4" />}
      </span>
      <span suppressHydrationWarning>{mounted ? currentLabel : lightLabel}</span>
    </button>
  );
}
