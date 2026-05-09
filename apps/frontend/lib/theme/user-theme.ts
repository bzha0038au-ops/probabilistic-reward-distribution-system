export type UserTheme = 'light' | 'dark';

export const USER_THEME_STORAGE_KEY = 'reward-landing-theme';
export const USER_THEME_ATTRIBUTE = 'data-landing-theme';

export const userThemeInitScript = `(() => {
  try {
    const storageKey = '${USER_THEME_STORAGE_KEY}';
    const attribute = '${USER_THEME_ATTRIBUTE}';
    const storedTheme = window.localStorage.getItem(storageKey);
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    const theme = storedTheme === 'dark' || storedTheme === 'light'
      ? storedTheme
      : prefersDark
        ? 'dark'
        : 'light';

    document.documentElement.setAttribute(attribute, theme);
    document.documentElement.style.colorScheme = theme === 'dark' ? 'dark' : 'light';
  } catch (error) {
    document.documentElement.setAttribute('${USER_THEME_ATTRIBUTE}', 'light');
    document.documentElement.style.colorScheme = 'light';
  }
})();`;

export const resolveInitialUserTheme = (): UserTheme => {
  if (typeof window === 'undefined') return 'light';

  const storedTheme = window.localStorage.getItem(USER_THEME_STORAGE_KEY);
  if (storedTheme === 'light' || storedTheme === 'dark') {
    return storedTheme;
  }

  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
};

export const applyUserTheme = (theme: UserTheme) => {
  document.documentElement.setAttribute(USER_THEME_ATTRIBUTE, theme);
  document.documentElement.style.colorScheme = theme === 'dark' ? 'dark' : 'light';
};
