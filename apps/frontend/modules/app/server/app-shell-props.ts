import type { CurrentUserSessionResponse } from '@reward/shared-types/auth';

import type { AppShellNavItem } from '@/modules/app/components/app-shell-frame';

type Translate = (key: string, params?: Record<string, string | number>) => string;

export function buildAppShellProps(
  t: Translate,
  currentSession: CurrentUserSessionResponse,
  homeHref = '/',
) {
  const topNav: AppShellNavItem[] = [
    { href: homeHref, label: t('app.navHome'), icon: 'home', match: 'exact' },
    {
      href: '/app/holdem',
      label: t('app.navGames'),
      icon: 'games',
      prefixes: ['/app/holdem', '/app/blackjack', '/app/slot', '/app/quick-eight'],
    },
    { href: '/app/markets', label: t('app.navMarkets'), icon: 'markets', match: 'prefix' },
    { href: '/app/wallet', label: t('app.navWallet'), icon: 'wallet', match: 'prefix' },
    { href: '/app/fairness', label: t('app.navFairness'), icon: 'fairness', match: 'prefix' },
  ];

  const homeTopNav: AppShellNavItem[] = [
    { href: `${homeHref}#games`, label: 'Games', match: 'exact' },
    { href: `${homeHref}#rewards`, label: 'Rewards', match: 'exact' },
    { href: `${homeHref}#leaderboard`, label: 'Leaderboard', match: 'exact' },
    { href: `${homeHref}#fairness`, label: 'Fairness', match: 'exact' },
    { href: `${homeHref}#docs`, label: 'Docs', match: 'exact' },
    { href: `${homeHref}#about`, label: 'About', match: 'exact' },
  ];

  const railPrimary: AppShellNavItem[] = [
    { href: '/app/community', label: t('app.navCommunity'), icon: 'community' },
    { href: '/app/rewards', label: t('app.navRewards'), icon: 'rewards' },
    { href: '/app/notifications', label: t('app.navNotifications'), icon: 'notifications' },
    { href: '/app/markets/portfolio', label: t('app.navPortfolio'), icon: 'portfolio' },
  ];

  const railSecondary: AppShellNavItem[] = [
    { href: '/app/profile', label: t('app.navProfile'), icon: 'profile' },
    { href: '/app/security', label: t('app.navSecurity'), icon: 'security' },
    { href: '/app/verification', label: t('app.navVerification'), icon: 'kyc' },
  ];

  const mobileTabs: AppShellNavItem[] = [
    { href: homeHref, label: t('app.navHome'), icon: 'home', match: 'exact' },
    { href: '/app/markets', label: t('app.navMarkets'), icon: 'markets', match: 'prefix' },
    {
      href: '/app/holdem',
      label: t('app.navGames'),
      icon: 'games',
      prefixes: ['/app/holdem', '/app/blackjack', '/app/slot', '/app/quick-eight', '/app/gacha'],
    },
    { href: '/app/community', label: t('app.navCommunity'), icon: 'community', match: 'prefix' },
    {
      href: '/app/profile',
      label: t('app.navProfile'),
      icon: 'profile',
      prefixes: ['/app/profile', '/app/security', '/app/wallet', '/app/rewards', '/app/verification', '/app/notifications', '/app/payments'],
    },
  ];

  return {
    homeHref,
    brandLabel: t('marketing.nav.brand'),
    homeBrandLabel: 'Last Station',
    homeThemeLightLabel: t('marketing.nav.themeLight'),
    homeThemeDarkLabel: t('marketing.nav.themeDark'),
    shellTitle: t('app.shellTitle'),
    signedInAsLabel: t('app.signedInAs', { email: currentSession.user.email }),
    dailySpinLabel: 'Daily Spin',
    signOutLabel: t('common.signOut'),
    topNav,
    homeTopNav,
    railPrimary,
    railSecondary,
    mobileTabs,
  };
}
