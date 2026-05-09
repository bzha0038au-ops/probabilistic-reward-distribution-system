'use client';

import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import type { IconType } from 'react-icons';
import {
  TbBell,
  TbChartDonut,
  TbGiftFilled,
  TbHome2,
  TbId,
  TbLayoutDashboard,
  TbCards,
  TbRosetteDiscountCheck,
  TbShieldCheck,
  TbSparkles,
  TbUser,
  TbUserShield,
  TbUsers,
  TbWallet,
} from 'react-icons/tb';
import type { CurrentUserSessionResponse } from '@reward/shared-types/auth';

import { LocaleSwitcher } from '@/components/locale-switcher';
import { LogoutForm } from '@/components/logout-form';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { LandingThemeToggle } from '@/modules/marketing/components/theme-toggle';
import { NotificationsBell } from './notifications-bell';

export type AppShellNavItem = {
  href: string;
  label: string;
  icon?: AppShellIconName;
  match?: 'exact' | 'prefix';
  prefixes?: string[];
};

type AppShellIconName =
  | 'home'
  | 'dashboard'
  | 'games'
  | 'tables'
  | 'markets'
  | 'wallet'
  | 'fairness'
  | 'community'
  | 'rewards'
  | 'notifications'
  | 'portfolio'
  | 'profile'
  | 'security'
  | 'kyc'
  | 'spin';

const appShellIconMap: Record<AppShellIconName, IconType> = {
  home: TbHome2,
  dashboard: TbLayoutDashboard,
  games: TbCards,
  tables: TbCards,
  markets: TbChartDonut,
  wallet: TbWallet,
  fairness: TbShieldCheck,
  community: TbUsers,
  rewards: TbGiftFilled,
  notifications: TbBell,
  portfolio: TbRosetteDiscountCheck,
  profile: TbUser,
  security: TbUserShield,
  kyc: TbId,
  spin: TbSparkles,
};

type AppShellFrameProps = {
  children: ReactNode;
  currentSession: CurrentUserSessionResponse;
  brandLabel: string;
  homeBrandLabel?: string;
  homeThemeLightLabel?: string;
  homeThemeDarkLabel?: string;
  shellTitle: string;
  signedInAsLabel: string;
  dailySpinLabel: string;
  signOutLabel: string;
  topNav: AppShellNavItem[];
  homeTopNav?: AppShellNavItem[];
  railPrimary: AppShellNavItem[];
  railSecondary?: AppShellNavItem[];
  mobileTabs?: AppShellNavItem[];
  dailySpinHref?: string;
  forceOverviewHome?: boolean;
};

const matchesPath = (pathname: string, item: AppShellNavItem) => {
  if (item.prefixes?.some((prefix) => pathname.startsWith(prefix))) {
    return true;
  }

  if (item.match === 'exact') {
    return pathname === item.href;
  }

  return pathname === item.href || pathname.startsWith(`${item.href}/`);
};

function NavGlyph({ glyph }: { glyph?: AppShellIconName }) {
  const Icon = glyph ? appShellIconMap[glyph] : null;

  return (
    <span
      aria-hidden="true"
      className="user-shell-glyph inline-flex h-9 w-9 items-center justify-center rounded-full border text-base text-current"
    >
      {Icon ? <Icon className="h-5 w-5" /> : '•'}
    </span>
  );
}

function InlineShellIcon({ icon }: { icon?: AppShellIconName }) {
  if (!icon) return null;
  const Icon = appShellIconMap[icon];

  return <Icon aria-hidden="true" className="h-4 w-4" />;
}

function AppBrand({
  href,
  label,
  home,
}: {
  href: string;
  label: string;
  home?: boolean;
}) {
  return (
    <Link
      href={href}
      className={cn(
        'inline-flex shrink-0 items-center gap-3 rounded-[1rem] transition',
        home ? 'px-0 py-0 text-[#fff7e8]' : 'retro-brand-mark px-4 py-2 text-[1.1rem] sm:text-[1.35rem]',
      )}
    >
      <span
        className={cn(
          'relative shrink-0 overflow-hidden',
          home
            ? 'h-10 w-10 rounded-[0.85rem] lg:h-12 lg:w-12 lg:rounded-[0.9rem]'
            : 'user-shell-glyph h-10 w-10 rounded-full border',
        )}
      >
        <Image
          src="/assets/home/icon.png"
          alt=""
          fill
          sizes="48px"
          className="object-cover"
        />
      </span>
      <span
        className={cn(
          'font-black uppercase leading-none tracking-[-0.05em]',
          home ? 'text-[1.3rem] sm:text-[1.7rem] lg:text-[2.2rem]' : '',
        )}
      >
        {home ? (
          <>
            <span className="home-brand-primary">Last</span>{' '}
            <span className="home-brand-accent">Station</span>
          </>
        ) : (
          label
        )}
      </span>
    </Link>
  );
}

export function AppShellFrame(props: AppShellFrameProps) {
  const {
    children,
    currentSession,
    brandLabel,
    homeBrandLabel = 'Last Station',
    homeThemeLightLabel = 'Light',
    homeThemeDarkLabel = 'Night',
    shellTitle,
    signedInAsLabel,
    dailySpinLabel,
    signOutLabel,
    topNav,
    homeTopNav,
    railPrimary,
    railSecondary = [],
    mobileTabs = [],
    dailySpinHref = '/app/slot',
    forceOverviewHome = false,
  } = props;
  const pathname = usePathname();
  const isOverviewHome = forceOverviewHome || pathname === '/' || pathname === '/app';
  const isGuestOverviewHome =
    isOverviewHome &&
    (currentSession.user.id === 0 || currentSession.session.sessionId === 'guest-home');
  const visibleTopNav = isOverviewHome ? homeTopNav ?? topNav : topNav;

  return (
    <div
      className={cn(
        'min-h-app-screen',
        isOverviewHome
          ? cn(
              'landing-shell home-overview-shell text-[var(--landing-text)]',
              isGuestOverviewHome ? 'guest-home-shell' : 'member-home-shell',
            )
          : 'landing-shell user-app-shell text-[var(--user-shell-main-text)]',
      )}
    >
      <header
        className={cn(
          'sticky top-0 z-40 border-b-2',
          isOverviewHome
            ? 'home-shell-header border-[var(--landing-nav-shell-border)] bg-[var(--landing-nav-shell-bg)] backdrop-blur-xl'
            : 'user-shell-header border-[var(--user-shell-header-border)] bg-[var(--user-shell-header-bg)] backdrop-blur-xl',
        )}
      >
        <div
          className={cn(
            'page-safe-x mx-auto flex w-full items-center justify-between',
            isOverviewHome
              ? 'max-w-[1600px] flex-wrap gap-3 py-3 lg:h-24 lg:flex-nowrap lg:gap-6 lg:py-0'
              : 'h-20 max-w-[1600px] gap-6',
          )}
        >
          <div
            className={cn(
              'flex min-w-0 items-center',
              isOverviewHome ? 'w-full gap-4 lg:w-auto lg:gap-6' : 'gap-6',
            )}
          >
            <AppBrand href="/" label={isOverviewHome ? homeBrandLabel : brandLabel} home={isOverviewHome} />

            <nav className={cn('hidden items-center', isOverviewHome ? 'gap-10 lg:flex' : 'gap-8 xl:flex')}>
              {visibleTopNav.map((item) => {
                const active = matchesPath(pathname, item);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? 'page' : undefined}
                    className={cn(
                      isOverviewHome
                        ? 'home-shell-nav-link text-[0.92rem] font-black uppercase tracking-[0.08em] transition'
                        : 'retro-shell-link h-full py-1',
                      !isOverviewHome && active && 'retro-shell-link-active',
                    )}
                  >
                    {isOverviewHome ? null : <InlineShellIcon icon={item.icon} />}
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className={cn('flex items-center gap-3', isOverviewHome && 'w-full justify-end lg:w-auto')}>
            {!isOverviewHome ? (
              <NotificationsBell
                className="user-shell-control !h-10 !px-3 hover:!text-[var(--landing-nav-link-hover-text)]"
                badgeClassName="!bg-[var(--retro-gold)] !text-[var(--retro-ink)]"
              />
            ) : null}
            {isOverviewHome ? (
              <LocaleSwitcher
                variant="compact"
                containerClassName="flex"
                triggerClassName="!border-[var(--landing-nav-control-border)] !bg-[var(--landing-nav-control-bg)] !px-3 !py-2 !text-[0.76rem] !text-[var(--landing-nav-control-text)] hover:!border-[var(--landing-nav-control-hover-border)] hover:!bg-[var(--landing-nav-control-hover-bg)] hover:!text-[var(--landing-nav-link-hover-text)] sm:!px-4 sm:!text-[0.82rem]"
                menuClassName="border-[var(--landing-nav-control-border)] bg-[var(--landing-nav-menu-bg)] text-[var(--landing-nav-control-text)]"
                optionClassName="hover:bg-[var(--landing-nav-menu-option-hover-bg)] disabled:bg-[var(--landing-nav-menu-option-active-bg)] disabled:text-[var(--landing-nav-menu-option-active-text)]"
              />
            ) : null}
            {isOverviewHome ? (
              <LandingThemeToggle
                lightLabel={homeThemeLightLabel}
                darkLabel={homeThemeDarkLabel}
              />
            ) : null}
            {!isOverviewHome ? (
              <LocaleSwitcher
                size="sm"
                containerClassName="hidden sm:flex"
                buttonClassName="!h-10 !min-w-[3.6rem] !rounded-full !border-2 !font-semibold !tracking-[0.12em]"
                activeButtonClassName="user-shell-locale-active"
                inactiveButtonClassName="user-shell-control hover:!text-[var(--landing-nav-link-hover-text)]"
              />
            ) : null}
            {isOverviewHome ? null : (
              <LogoutForm
                label={signOutLabel}
                buttonClassName="user-shell-primary-cta !rounded-full !px-5 !text-[0.82rem] !font-semibold !uppercase !tracking-[0.18em]"
              />
            )}
          </div>
        </div>
      </header>

      <div className="flex min-h-[calc(var(--app-height)-5rem)]">
        {!isOverviewHome ? (
          <aside className="retro-scroll-mask user-shell-rail hidden w-72 shrink-0 flex-col px-4 py-6 xl:flex">
            <div className="space-y-3 px-2">
              <div className="user-shell-rail-card rounded-[1.25rem] p-4">
                <AppBrand href="/" label={brandLabel} />
                <p className="text-[0.82rem] font-semibold uppercase tracking-[0.22em] text-[var(--retro-gold)]">
                  {shellTitle}
                </p>
                <p className="user-shell-copy mt-2 break-all text-sm">
                  {signedInAsLabel}
                </p>
              </div>
            </div>

            <div className="mt-8 flex flex-1 flex-col gap-2">
              {railPrimary.map((item) => {
                const active = matchesPath(pathname, item);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? 'page' : undefined}
                    className={cn('retro-rail-link', active && 'retro-rail-link-active')}
                  >
                    <NavGlyph glyph={item.icon} />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </div>

            <div className="user-shell-divider mt-6 border-t-2 pt-6">
              <Button
                asChild
                variant="arcadeDark"
                size="xl"
                className="w-full justify-center rounded-[1.2rem]"
              >
                <Link href={dailySpinHref}>
                  <NavGlyph glyph="spin" />
                  {dailySpinLabel}
                </Link>
              </Button>
            </div>

            {railSecondary.length > 0 ? (
              <div className="user-shell-divider mt-6 border-t pt-6">
                <div className="flex flex-col gap-2">
                  {railSecondary.map((item) => {
                    const active = matchesPath(pathname, item);
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        aria-current={active ? 'page' : undefined}
                        className={cn(
                          'retro-rail-link text-[0.76rem] tracking-[0.16em]',
                          active && 'retro-rail-link-active',
                        )}
                      >
                        <NavGlyph glyph={item.icon} />
                        <span>{item.label}</span>
                      </Link>
                    );
                  })}
                </div>
              </div>
            ) : null}
          </aside>
        ) : null}

        <main
          className={cn(
            'relative min-w-0 flex-1 text-[var(--retro-ink)]',
            isOverviewHome ? 'bg-transparent text-[var(--landing-text)]' : 'user-shell-main text-[var(--user-shell-main-text)]',
          )}
        >
          {!isOverviewHome ? (
            <div className="user-shell-dot-mask pointer-events-none absolute inset-0 retro-dot-overlay" />
          ) : null}
          <div
            className={cn(
              'page-safe-y relative mx-auto w-full',
              isOverviewHome
                ? 'page-safe-x max-w-[1520px]'
                : 'page-safe-x max-w-[1520px]',
            )}
          >
            {children}
            <div aria-hidden="true" className="h-20 xl:hidden" />
          </div>
        </main>
      </div>

      {mobileTabs.length > 0 ? (
        <nav
          aria-label="Mobile tab bar"
          className="page-safe-x page-safe-bottom fixed inset-x-0 bottom-0 z-40 xl:hidden"
        >
          <div
            className={cn(
              'mx-auto mb-2 flex h-[4.75rem] w-full max-w-2xl items-end gap-2 rounded-[1.6rem] border-2 px-3 pb-2 pt-1 backdrop-blur',
              'user-shell-tabbar',
            )}
          >
            {mobileTabs.map((item) => {
              const active = matchesPath(pathname, item);
              const emphasized = item.icon === 'games';
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'group flex min-w-0 flex-1 flex-col items-center text-center transition-transform',
                    emphasized
                      ? '-translate-y-7 justify-start self-start'
                      : 'justify-end gap-1 pb-1',
                  )}
                >
                  <span
                    className={cn(
                      'inline-flex items-center justify-center transition-all',
                        emphasized
                          ? active
                            ? 'user-shell-tabbar-emphasis user-shell-tabbar-emphasis-active h-[4.6rem] w-[4.6rem] rounded-full'
                            : 'user-shell-tabbar-emphasis h-[4.6rem] w-[4.6rem] rounded-full'
                          : active
                            ? 'user-shell-tabbar-pill-active h-10 w-10 rounded-[1rem]'
                            : 'user-shell-tabbar-pill h-10 w-10 rounded-[1rem] group-hover:border-[var(--retro-gold)]',
                    )}
                  >
                    <InlineShellIcon icon={item.icon} />
                  </span>
                  <span
                    className={cn(
                      'truncate text-[0.58rem] font-semibold uppercase tracking-[0.12em]',
                      emphasized
                        ? active
                          ? 'user-shell-tabbar-emphasis-label-active mt-2.5'
                          : 'user-shell-tabbar-emphasis-label mt-2.5'
                        : active
                          ? 'user-shell-tabbar-label-active'
                          : 'user-shell-tabbar-label',
                    )}
                  >
                    {item.label}
                  </span>
                </Link>
              );
            })}
          </div>
        </nav>
      ) : null}
    </div>
  );
}
