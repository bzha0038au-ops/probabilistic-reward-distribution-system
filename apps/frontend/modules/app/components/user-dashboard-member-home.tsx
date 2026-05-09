'use client';

import Image from 'next/image';
import Link from 'next/link';
import { startTransition, useState } from 'react';
import type { IconType } from 'react-icons';
import {
  TbArrowRight,
  TbBellRinging,
  TbCards,
  TbChartDonut,
  TbGiftFilled,
  TbShieldCheck,
  TbSparkles,
  TbWallet,
} from 'react-icons/tb';

import { useLocale } from '@/components/i18n-provider';
import { cn } from '@/lib/utils';
import { useCurrentUserSession } from './current-session-provider';
import type { UserDashboardCopy } from './user-dashboard-copy';

type Translate = (key: string) => string;
type FeedSegment = 'forYou' | 'live' | 'rewards';

type UserDashboardMemberHomeProps = {
  copy: UserDashboardCopy;
  emailVerified: boolean;
  phoneVerified: boolean;
  showGameplayRoutes: boolean;
  t: Translate;
};

type MenuTile = {
  href: string;
  image: string;
  label: string;
};

type FeedCard = {
  href: string;
  image: string;
  icon: IconType;
  label: string;
  title: string;
  body: string;
  statLabel: string;
  statValue: string;
  actionLabel: string;
  segments: FeedSegment[];
  tone: 'pink' | 'cyan' | 'amber';
};

const MENU_TILE_PATHS = {
  en: [
    '/assets/tiktok-home/home-menu1.png',
    '/assets/tiktok-home/home-menu2.png',
    '/assets/tiktok-home/home-menu3.png',
    '/assets/tiktok-home/home-menu4.png',
    '/assets/tiktok-home/home-menu5.png',
  ],
  'zh-CN': [
    '/assets/tiktok-home/home-menu1-cn.png',
    '/assets/tiktok-home/home-menu2-cn.png',
    '/assets/tiktok-home/home-menu3-cn.png',
    '/assets/tiktok-home/home-menu4-cn.png',
    '/assets/tiktok-home/home-menu5-cn.png',
  ],
} as const;

function routeToneClass(tone: FeedCard['tone']) {
  switch (tone) {
    case 'cyan':
      return 'border-[#68e9ff3d] bg-[linear-gradient(180deg,rgba(16,18,32,0.94),rgba(9,13,24,0.98))]';
    case 'amber':
      return 'border-[#f5c46a40] bg-[linear-gradient(180deg,rgba(34,21,12,0.96),rgba(16,12,9,0.98))]';
    default:
      return 'border-[#f85d9f3d] bg-[linear-gradient(180deg,rgba(28,14,32,0.96),rgba(10,8,16,0.98))]';
  }
}

export function UserDashboardMemberHome({
  copy: c,
  emailVerified,
  phoneVerified,
  showGameplayRoutes,
  t,
}: UserDashboardMemberHomeProps) {
  const locale = useLocale();
  const currentSession = useCurrentUserSession();
  const [segment, setSegment] = useState<FeedSegment>('forYou');
  const artLocale = locale === 'zh-CN' ? 'zh-CN' : 'en';
  const menuPaths = MENU_TILE_PATHS[artLocale];
  const profileHandle = currentSession.user.email.split('@')[0] ?? 'player';
  const accountState =
    emailVerified && phoneVerified ? c.verified : c.pending;
  const feedTabs: Array<{ id: FeedSegment; label: string }> = [
    { id: 'forYou', label: c.feedTabForYou },
    { id: 'live', label: c.feedTabLive },
    { id: 'rewards', label: c.feedTabRewards },
  ];
  const menuTiles: MenuTile[] = [
    {
      href: '/app/slot',
      image: menuPaths[0],
      label: c.gachaTitle,
    },
    {
      href: '/app/rewards',
      image: menuPaths[1],
      label: t('app.navRewards'),
    },
    {
      href: '/app/markets',
      image: menuPaths[2],
      label: t('app.navMarkets'),
    },
    {
      href: '/app/notifications',
      image: menuPaths[3],
      label: t('app.navNotifications'),
    },
    {
      href: '/app/holdem',
      image: menuPaths[4],
      label: c.holdemTitle,
    },
  ];
  const feedCards: FeedCard[] = [
    {
      href: '/app/slot',
      image: '/assets/tiktok-home/gatcha-hero1.png',
      icon: TbSparkles,
      label: t('app.navRewards'),
      title: c.gachaTitle,
      body: c.homeGachaDescription,
      statLabel: c.routeRewardRangeLabel,
      statValue: c.homeStatRewardsValue,
      actionLabel: c.gachaOpen,
      segments: ['forYou', 'rewards'],
      tone: 'amber',
    },
    {
      href: '/app/holdem',
      image: '/assets/tiktok-home/homecard-hero4.png',
      icon: TbCards,
      label: t('app.navGames'),
      title: c.holdemTitle,
      body: c.holdemDescription,
      statLabel: c.homeStatTablesLabel,
      statValue: c.homeStatTablesValue,
      actionLabel: c.holdemOpen,
      segments: ['forYou', 'live'],
      tone: 'pink',
    },
    {
      href: '/app/markets',
      image: '/assets/tiktok-home/market-hero.png',
      icon: TbChartDonut,
      label: t('app.navMarkets'),
      title: c.marketsTitle,
      body: c.homeMarketsDescription,
      statLabel: c.routePlayersLabel,
      statValue: c.homeStatPlayersValue,
      actionLabel: c.marketsOpen,
      segments: ['forYou', 'live'],
      tone: 'cyan',
    },
    {
      href: '/app/rewards',
      image: '/assets/tiktok-home/notifications-hero1.png',
      icon: TbGiftFilled,
      label: t('app.navRewards'),
      title: c.rewardsRouteTitle,
      body: c.rewardsRouteDescription,
      statLabel: c.homeStatRewardsLabel,
      statValue: c.homeRewardPulseValue,
      actionLabel: c.rewardsRouteOpen,
      segments: ['forYou', 'rewards'],
      tone: 'pink',
    },
    {
      href: '/app/notifications',
      image: '/assets/tiktok-home/notifications-hero3.png',
      icon: TbBellRinging,
      label: t('app.navNotifications'),
      title: t('app.navNotifications'),
      body: c.verificationBanner,
      statLabel: c.securitySummaryLevel,
      statValue: accountState,
      actionLabel: t('app.navNotifications'),
      segments: ['live', 'rewards'],
      tone: 'cyan',
    },
  ];
  const filteredCards =
    segment === 'forYou'
      ? feedCards
      : feedCards.filter((card) => card.segments.includes(segment));

  if (!showGameplayRoutes) {
    return null;
  }

  return (
    <section className="space-y-5 text-[#ffe3ee] lg:space-y-6">
      <div id="about" className="space-y-4">
        <div className="flex flex-col gap-4 rounded-[1.8rem] border border-white/10 bg-[rgba(10,7,18,0.86)] p-4 shadow-[0_28px_90px_rgba(3,0,15,0.42)] backdrop-blur xl:flex-row xl:items-center xl:justify-between">
          <div className="min-w-0">
            <p className="text-[0.7rem] font-black uppercase tracking-[0.28em] text-[#68e9ff]">
              {currentSession.user.email}
            </p>
            <h2 className="mt-3 max-w-[16ch] text-[2rem] font-black uppercase leading-[0.9] tracking-[-0.06em] text-white sm:text-[2.7rem]">
              {c.homePosterTitle}
            </h2>
            <p className="mt-3 max-w-[42rem] text-sm leading-6 text-[rgba(255,227,238,0.78)] sm:text-base">
              {c.homePosterDescription}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {feedTabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() =>
                  startTransition(() => {
                    setSegment(tab.id);
                  })
                }
                className={cn(
                  'rounded-full border px-4 py-2 text-[0.72rem] font-black uppercase tracking-[0.18em] transition',
                  segment === tab.id
                    ? 'border-[#68e9ff] bg-[#68e9ff] text-[#07101c]'
                    : 'border-white/10 bg-white/5 text-[rgba(255,227,238,0.76)] hover:border-white/20 hover:bg-white/8 hover:text-white',
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-4 xl:grid-cols-[minmax(0,1.42fr)_22rem]">
          <div className="space-y-4">
            <div className="relative overflow-hidden rounded-[2rem] border border-white/10 bg-[#120d1c]">
              <Image
                src="/assets/tiktok-home/homecard-hero6.png"
                alt={c.homePosterTitle}
                fill
                priority
                sizes="(min-width: 1280px) 70vw, 100vw"
                className="object-cover object-center"
              />
              <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(9,7,15,0.88)_0%,rgba(9,7,15,0.54)_48%,rgba(9,7,15,0.2)_100%)]" />
              <div className="absolute inset-x-0 top-0 h-24 bg-[radial-gradient(circle_at_top,rgba(104,233,255,0.16),transparent_60%)]" />

              <div className="relative flex min-h-[25rem] flex-col justify-between p-5 sm:p-7">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full border border-[#f85d9f3d] bg-[rgba(248,93,159,0.14)] px-3 py-1 text-[0.68rem] font-black uppercase tracking-[0.2em] text-[#ff9fc4]">
                    {c.overviewHeroEyebrow}
                  </span>
                  <span className="rounded-full border border-white/10 bg-[rgba(255,255,255,0.06)] px-3 py-1 text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-[rgba(255,227,238,0.72)]">
                    @{profileHandle}
                  </span>
                </div>

                <div className="max-w-[30rem]">
                  <h3 className="text-[2.2rem] font-black uppercase leading-[0.92] tracking-[-0.06em] text-white sm:text-[3.25rem]">
                    {c.overviewHeroTitle}
                  </h3>
                  <p className="mt-3 max-w-[32rem] text-sm leading-6 text-[rgba(255,227,238,0.82)] sm:text-base">
                    {c.overviewHeroDescription}
                  </p>

                  <div className="mt-5 flex flex-wrap gap-3">
                    <Link
                      href="/app/holdem"
                      className="inline-flex items-center gap-2 rounded-full bg-[#f85d9f] px-5 py-3 text-[0.76rem] font-black uppercase tracking-[0.18em] text-[#140c1d] transition hover:bg-[#ff6eb4]"
                    >
                      {c.homePosterPrimary}
                      <TbArrowRight className="h-4 w-4" />
                    </Link>
                    <Link
                      href="/app/rewards"
                      className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-[rgba(255,255,255,0.06)] px-5 py-3 text-[0.76rem] font-black uppercase tracking-[0.18em] text-white transition hover:border-white/20 hover:bg-white/10"
                    >
                      {c.overviewHeroSecondary}
                    </Link>
                  </div>
                </div>

                <div className="grid gap-3 pt-6 sm:grid-cols-3">
                  <div className="rounded-[1.3rem] border border-white/10 bg-[rgba(255,255,255,0.06)] p-4 backdrop-blur">
                    <p className="text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-[rgba(255,227,238,0.62)]">
                      {c.currentBalance}
                    </p>
                    <p className="mt-2 text-[1.5rem] font-black tracking-[-0.04em] text-white">
                      {c.homeRewardPulseValue}
                    </p>
                  </div>
                  <div className="rounded-[1.3rem] border border-white/10 bg-[rgba(255,255,255,0.06)] p-4 backdrop-blur">
                    <p className="text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-[rgba(255,227,238,0.62)]">
                      {c.homeStatTablesLabel}
                    </p>
                    <p className="mt-2 text-[1.5rem] font-black tracking-[-0.04em] text-white">
                      {c.homeStatTablesValue}
                    </p>
                  </div>
                  <div className="rounded-[1.3rem] border border-white/10 bg-[rgba(255,255,255,0.06)] p-4 backdrop-blur">
                    <p className="text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-[rgba(255,227,238,0.62)]">
                      {c.securitySummaryLevel}
                    </p>
                    <p className="mt-2 text-[1.5rem] font-black tracking-[-0.04em] text-white">
                      {accountState}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div id="games" className="space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-[0.72rem] font-black uppercase tracking-[0.2em] text-[#68e9ff]">
                    {c.homeExploreTitle}
                  </p>
                  <h3 className="mt-2 text-[1.55rem] font-black uppercase tracking-[-0.05em] text-white">
                    {c.homeChooseTitle}
                  </h3>
                </div>
                <Link
                  href="/app/holdem"
                  className="inline-flex items-center gap-2 text-[0.72rem] font-black uppercase tracking-[0.18em] text-[#ff9fc4]"
                >
                  {c.homeChooseViewAll}
                  <TbArrowRight className="h-4 w-4" />
                </Link>
              </div>

              <div className="grid gap-3 sm:grid-cols-5">
                {menuTiles.map((tile) => (
                  <Link
                    key={tile.href}
                    href={tile.href}
                    className="group overflow-hidden rounded-[1.45rem] border border-white/10 bg-[rgba(255,255,255,0.04)] transition hover:border-white/20 hover:bg-[rgba(255,255,255,0.06)]"
                  >
                    <div className="relative aspect-[0.92]">
                      <Image
                        src={tile.image}
                        alt={tile.label}
                        fill
                        sizes="(min-width: 640px) 18vw, 44vw"
                        className="object-cover object-center transition duration-300 group-hover:scale-[1.03]"
                      />
                    </div>
                    <div className="border-t border-white/10 px-3 py-3">
                      <p className="truncate text-[0.72rem] font-black uppercase tracking-[0.14em] text-white">
                        {tile.label}
                      </p>
                    </div>
                  </Link>
                ))}
              </div>
            </div>

            <div id="rewards" className="space-y-3">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <p className="text-[0.72rem] font-black uppercase tracking-[0.2em] text-[#f5c46a]">
                    {c.overviewQueueTitle}
                  </p>
                  <p className="mt-2 max-w-[38rem] text-sm leading-6 text-[rgba(255,227,238,0.68)]">
                    {c.overviewQueueDescription}
                  </p>
                </div>
                <span className="text-[0.72rem] font-black uppercase tracking-[0.18em] text-[rgba(255,227,238,0.56)]">
                  {feedTabs.find((tab) => tab.id === segment)?.label}
                </span>
              </div>

              <div className="space-y-4">
                {filteredCards.map((card) => {
                  const Icon = card.icon;
                  return (
                    <article
                      key={card.href}
                      className={cn(
                        'group relative overflow-hidden rounded-[2rem] border shadow-[0_24px_80px_rgba(3,0,15,0.42)]',
                        routeToneClass(card.tone),
                      )}
                    >
                      <div className="absolute inset-y-0 right-0 w-full sm:w-[54%]">
                        <Image
                          src={card.image}
                          alt={card.title}
                          fill
                          sizes="(min-width: 1280px) 38vw, 100vw"
                          className="object-cover object-center transition duration-500 group-hover:scale-[1.03]"
                        />
                      </div>
                      <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(9,7,15,0.94)_0%,rgba(9,7,15,0.82)_34%,rgba(9,7,15,0.2)_100%)] sm:bg-[linear-gradient(90deg,rgba(9,7,15,0.96)_0%,rgba(9,7,15,0.84)_46%,rgba(9,7,15,0.28)_100%)]" />

                      <div className="relative flex min-h-[24rem] flex-col justify-between gap-6 p-5 sm:min-h-[28rem] sm:max-w-[52%] sm:p-7">
                        <div className="space-y-4">
                          <div className="flex items-center justify-between gap-3">
                            <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-[rgba(255,255,255,0.07)] px-3 py-2">
                              <Icon className="h-4 w-4 text-[#68e9ff]" />
                              <span className="text-[0.68rem] font-black uppercase tracking-[0.18em] text-[rgba(255,227,238,0.88)]">
                                {card.label}
                              </span>
                            </div>

                            <div className="hidden items-center gap-2 sm:flex">
                              <span className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-[rgba(255,255,255,0.06)] text-[#ffe3ee]">
                                <TbSparkles className="h-4 w-4" />
                              </span>
                              <span className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-[rgba(255,255,255,0.06)] text-[#ffe3ee]">
                                <TbShieldCheck className="h-4 w-4" />
                              </span>
                            </div>
                          </div>

                          <div>
                            <h3 className="max-w-[12ch] text-[2rem] font-black uppercase leading-[0.92] tracking-[-0.06em] text-white sm:text-[2.8rem]">
                              {card.title}
                            </h3>
                            <p className="mt-3 max-w-[24rem] text-sm leading-6 text-[rgba(255,227,238,0.78)]">
                              {card.body}
                            </p>
                          </div>
                        </div>

                        <div className="space-y-4">
                          <div className="rounded-[1.4rem] border border-white/10 bg-[rgba(255,255,255,0.06)] p-4 backdrop-blur">
                            <p className="text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-[rgba(255,227,238,0.62)]">
                              {card.statLabel}
                            </p>
                            <p className="mt-2 text-[1.6rem] font-black tracking-[-0.05em] text-white">
                              {card.statValue}
                            </p>
                          </div>

                          <Link
                            href={card.href}
                            className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-3 text-[0.76rem] font-black uppercase tracking-[0.18em] text-[#130e1b] transition hover:bg-[#68e9ff]"
                          >
                            {card.actionLabel}
                            <TbArrowRight className="h-4 w-4" />
                          </Link>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          </div>

          <aside
            id="leaderboard"
            className="space-y-4 rounded-[2rem] border border-white/10 bg-[rgba(10,7,18,0.78)] p-4 shadow-[0_24px_80px_rgba(3,0,15,0.42)] backdrop-blur"
          >
            <div>
              <p className="text-[0.72rem] font-black uppercase tracking-[0.2em] text-[#68e9ff]">
                {c.overviewSignalsTitle}
              </p>
              <p className="mt-2 text-sm leading-6 text-[rgba(255,227,238,0.7)]">
                {c.overviewSignalsDescription}
              </p>
            </div>

            <div className="space-y-3">
              <div className="rounded-[1.4rem] border border-white/10 bg-[rgba(255,255,255,0.05)] p-4">
                <p className="text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-[rgba(255,227,238,0.6)]">
                  {c.currentBalance}
                </p>
                <div className="mt-2 flex items-center justify-between gap-3">
                  <p className="text-[1.5rem] font-black tracking-[-0.05em] text-white">
                    {c.homeRewardPulseValue}
                  </p>
                  <TbWallet className="h-5 w-5 text-[#68e9ff]" />
                </div>
              </div>

              <div className="rounded-[1.4rem] border border-white/10 bg-[rgba(255,255,255,0.05)] p-4">
                <p className="text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-[rgba(255,227,238,0.6)]">
                  {c.homeStatTablesLabel}
                </p>
                <div className="mt-2 flex items-center justify-between gap-3">
                  <p className="text-[1.5rem] font-black tracking-[-0.05em] text-white">
                    {c.homeStatTablesValue}
                  </p>
                  <TbCards className="h-5 w-5 text-[#ff9fc4]" />
                </div>
              </div>

              <div className="rounded-[1.4rem] border border-white/10 bg-[rgba(255,255,255,0.05)] p-4">
                <p className="text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-[rgba(255,227,238,0.6)]">
                  {c.securitySummaryLevel}
                </p>
                <div className="mt-2 flex items-center justify-between gap-3">
                  <p className="text-[1.5rem] font-black tracking-[-0.05em] text-white">
                    {accountState}
                  </p>
                  <TbShieldCheck className="h-5 w-5 text-[#68e9ff]" />
                </div>
              </div>
            </div>

            <div id="fairness" className="overflow-hidden rounded-[1.5rem] border border-white/10 bg-[rgba(255,255,255,0.04)]">
              <div className="relative aspect-[1.1]">
                <Image
                  src="/assets/tiktok-home/gatcha-icon2.png"
                  alt={c.homeTrustFairTitle}
                  fill
                  sizes="(min-width: 1280px) 22rem, 100vw"
                  className="object-cover object-center"
                />
                <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(9,7,15,0.12)_0%,rgba(9,7,15,0.92)_100%)]" />
                <div className="absolute inset-x-0 bottom-0 p-4">
                  <p className="text-[0.72rem] font-black uppercase tracking-[0.18em] text-[#f5c46a]">
                    {c.homeTrustFairTitle}
                  </p>
                  <p className="mt-2 text-sm leading-6 text-[rgba(255,227,238,0.78)]">
                    {c.homeTrustFairDescription}
                  </p>
                </div>
              </div>
            </div>

            <div id="docs" className="space-y-3">
              <div className="rounded-[1.4rem] border border-white/10 bg-[linear-gradient(180deg,rgba(27,16,43,0.94),rgba(14,10,22,0.98))] p-4">
                <p className="text-[0.72rem] font-black uppercase tracking-[0.18em] text-[#ff9fc4]">
                  {c.homeTrustTransparentTitle}
                </p>
                <p className="mt-2 text-sm leading-6 text-[rgba(255,227,238,0.74)]">
                  {c.homeTrustTransparentDescription}
                </p>
              </div>
              <div className="rounded-[1.4rem] border border-white/10 bg-[linear-gradient(180deg,rgba(17,19,36,0.94),rgba(10,12,22,0.98))] p-4">
                <p className="text-[0.72rem] font-black uppercase tracking-[0.18em] text-[#68e9ff]">
                  {c.homeTrustSecureTitle}
                </p>
                <p className="mt-2 text-sm leading-6 text-[rgba(255,227,238,0.74)]">
                  {c.homeTrustSecureDescription}
                </p>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </section>
  );
}
