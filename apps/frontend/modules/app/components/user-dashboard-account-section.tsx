'use client';

import type { CSSProperties } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import type { IconType } from 'react-icons';
import {
  TbArrowRight,
  TbEye,
  TbHeart,
  TbLock,
  TbShieldCheck,
  TbTrophy,
  TbUsers,
  TbWorld,
} from 'react-icons/tb';

import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { UserDashboardCopy } from './user-dashboard-copy';

type Translate = (key: string) => string;

type UserDashboardAccountSectionProps = {
  copy: UserDashboardCopy;
  emailVerified: boolean;
  phoneVerified: boolean;
  showGameplayRoutes: boolean;
  t: Translate;
};

type ActivitySlide = {
  eyebrow: string;
  title: string;
  description: string;
  primaryHref: string;
  primaryLabel: string;
  secondaryHref: string;
  secondaryLabel: string;
};

type ShowcaseGame = {
  href: string;
  title: string;
  subtitle: string;
  description: string;
  accent: 'violet' | 'gold' | 'plum';
  desktopArtwork: string;
  mobileArtwork: string;
};

type HomeMetric = {
  icon: IconType;
  value: string;
  label: string;
};

type TrustPillar = {
  icon: IconType;
  title: string;
  description: string;
};

function RewardPulseChart({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 260 112"
      aria-hidden="true"
      className={cn('h-28 w-full', className)}
      preserveAspectRatio="none"
    >
      <defs>
        <linearGradient id="reward-pulse-line" x1="0%" x2="100%" y1="0%" y2="0%">
          <stop offset="0%" stopColor="var(--home-overview-pulse-start)" />
          <stop offset="100%" stopColor="var(--home-overview-pulse-end)" />
        </linearGradient>
      </defs>
      <path
        d="M0 98C20 95 28 89 42 90C56 91 69 70 83 73C96 75 112 59 127 62C142 64 155 41 169 47C183 52 193 31 205 36C219 42 233 22 260 8"
        fill="none"
        stroke="url(#reward-pulse-line)"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="6"
      />
      <path
        d="M0 104C24 99 38 97 55 92C72 88 95 71 111 74C127 77 147 53 165 55C183 58 205 34 260 12V112H0Z"
        fill="url(#reward-pulse-line)"
        opacity="0.18"
      />
    </svg>
  );
}

function DesktopGameCard({ game }: { game: ShowcaseGame }) {
  const isGold = game.accent === 'gold';
  const accentStyles = {
    borderColor: isGold
      ? 'var(--home-overview-card-gold-border)'
      : 'var(--home-overview-card-dark-border)',
  } satisfies CSSProperties;
  const overlayStyles = {
    background: isGold
      ? 'var(--home-overview-card-gold-overlay)'
      : 'var(--home-overview-card-dark-overlay)',
  } satisfies CSSProperties;
  const fadeStyles = {
    background: isGold
      ? 'var(--home-overview-card-gold-fade)'
      : 'var(--home-overview-card-dark-fade)',
  } satisfies CSSProperties;
  const eyebrowStyles = {
    color: isGold
      ? 'var(--home-overview-card-gold-eyebrow)'
      : 'var(--home-overview-card-dark-eyebrow)',
  } satisfies CSSProperties;
  const titleStyles = {
    color: isGold
      ? 'var(--home-overview-card-gold-title)'
      : 'var(--home-overview-card-dark-title)',
  } satisfies CSSProperties;
  const descriptionStyles = {
    color: isGold
      ? 'var(--home-overview-card-gold-copy)'
      : 'var(--home-overview-card-dark-copy)',
  } satisfies CSSProperties;

  return (
    <Link
      href={game.href}
      className="home-overview-card-frame group relative min-h-[18rem] overflow-hidden rounded-[1.45rem] border-2 transition-transform hover:translate-x-[2px] hover:translate-y-[2px]"
      style={accentStyles}
    >
      <Image
        src={game.desktopArtwork}
        alt={game.title}
        fill
        sizes="(min-width: 1280px) 30vw, 33vw"
        className="object-cover object-center"
      />
      <div className="absolute inset-0" style={overlayStyles} />
      <div className="absolute inset-y-0 left-0 w-[63%]" style={fadeStyles} />
      <div className="relative flex h-full flex-col justify-between p-5">
        <div>
          <p className="text-[0.72rem] font-black uppercase tracking-[0.16em]" style={eyebrowStyles}>
            {game.subtitle}
          </p>
          <h3
            className="mt-2 max-w-[9ch] text-[2rem] font-black uppercase leading-[0.9] tracking-[-0.05em]"
            style={titleStyles}
          >
            {game.title}
          </h3>
          <p className="mt-4 max-w-[12rem] text-lg leading-7" style={descriptionStyles}>
            {game.description}
          </p>
        </div>

        <span
          aria-hidden="true"
          className="home-overview-card-arrow absolute bottom-4 right-4 inline-flex h-12 w-12 items-center justify-center rounded-full group-hover:translate-x-[2px] group-hover:translate-y-[2px]"
        >
          <TbArrowRight className="h-5 w-5" />
        </span>
      </div>
    </Link>
  );
}

function MobileGameCard({ game }: { game: ShowcaseGame }) {
  const isGold = game.accent === 'gold';
  const cardStyles = {
    borderColor: isGold
      ? 'var(--home-overview-mobile-gold-border)'
      : 'var(--home-overview-mobile-dark-border)',
    backgroundColor: isGold
      ? 'var(--home-overview-mobile-gold-bg)'
      : 'var(--home-overview-mobile-dark-bg)',
  } satisfies CSSProperties;
  const fadeStyles = {
    background: isGold
      ? 'var(--home-overview-mobile-gold-fade)'
      : 'var(--home-overview-mobile-dark-fade)',
  } satisfies CSSProperties;

  return (
    <Link
      href={game.href}
      className="home-overview-card-frame group relative block min-h-[9.8rem] overflow-hidden rounded-[1.2rem] border transition-transform hover:translate-x-[2px] hover:translate-y-[2px]"
      style={cardStyles}
    >
      <div className="absolute inset-y-0 left-0 w-[44%] overflow-hidden">
        <Image
          src={game.mobileArtwork}
          alt={game.title}
          fill
          sizes="(max-width: 640px) 45vw, 260px"
          className="object-cover object-left"
        />
      </div>
      <div className="absolute inset-y-0 left-[31%] w-[22%]" style={fadeStyles} />
      <div className="relative flex h-full items-center justify-between gap-3 p-3.5 pl-[42%]">
        <div className="min-w-0 flex-1">
          <p
            className="text-[0.68rem] font-black uppercase tracking-[0.16em]"
            style={{ color: 'var(--home-overview-mobile-eyebrow)' }}
          >
            {game.subtitle}
          </p>
          <h3
            className="mt-2 text-[1.55rem] font-black uppercase leading-[0.92] tracking-[-0.05em]"
            style={{ color: 'var(--home-overview-inverse-text)' }}
          >
            {game.title}
          </h3>
          <p
            className="mt-2.5 max-w-[11.25rem] text-[0.9rem] leading-5"
            style={{ color: 'var(--home-overview-mobile-copy)' }}
          >
            {game.description}
          </p>
        </div>

        <span
          aria-hidden="true"
          className="home-overview-card-arrow inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full group-hover:translate-x-[2px] group-hover:translate-y-[2px]"
          style={{ background: 'var(--home-overview-mobile-arrow-bg)' }}
        >
          <TbArrowRight className="h-5 w-5" />
        </span>
      </div>
    </Link>
  );
}

export function UserDashboardAccountSection({
  copy: c,
  showGameplayRoutes,
}: UserDashboardAccountSectionProps) {
  const slides: ActivitySlide[] = [
    {
      eyebrow: c.overviewHeroEyebrow,
      title: c.overviewHeroTitle,
      description: c.overviewHeroDescription,
      primaryHref: '/app/markets',
      primaryLabel: c.overviewHeroPrimary,
      secondaryHref: '/app/rewards',
      secondaryLabel: c.overviewHeroSecondary,
    },
    {
      eyebrow: c.overviewRewardsEyebrow,
      title: c.overviewRewardsTitle,
      description: c.overviewRewardsDescription,
      primaryHref: '/app/rewards',
      primaryLabel: c.overviewRewardsPrimary,
      secondaryHref: '/app/gacha',
      secondaryLabel: c.overviewRewardsSecondary,
    },
    {
      eyebrow: c.overviewCommunityEyebrow,
      title: c.overviewCommunityTitle,
      description: c.overviewCommunityDescription,
      primaryHref: '/app/community',
      primaryLabel: c.overviewCommunityPrimary,
      secondaryHref: '/app/fairness',
      secondaryLabel: c.overviewCommunitySecondary,
    },
  ];
  const activeSlide = slides[0]!;
  const showcaseGames: ShowcaseGame[] = [
    {
      href: '/app/blackjack',
      title: c.homeBlackjackTitle,
      subtitle: c.blackjackTitle,
      description: c.homeBlackjackDescription,
      accent: 'violet',
      desktopArtwork: '/assets/home/cardbg1-pc.png',
      mobileArtwork: '/assets/home/cardbg1-mobile.png',
    },
    {
      href: '/app/gacha',
      title: c.homeGachaTitle,
      subtitle: c.gachaTitle,
      description: c.homeGachaDescription,
      accent: 'gold',
      desktopArtwork: '/assets/home/cardbg2-pc.png',
      mobileArtwork: '/assets/home/cardbg2-mobile.png',
    },
    {
      href: '/app/markets',
      title: c.homeMarketsTitle,
      subtitle: c.marketsTitle,
      description: c.homeMarketsDescription,
      accent: 'plum',
      desktopArtwork: '/assets/home/cardbg3-pc.png',
      mobileArtwork: '/assets/home/cardbg3-mobile.png',
    },
  ];
  const metrics: HomeMetric[] = [
    { icon: TbUsers, value: c.homeStatPlayersValue, label: c.homeStatPlayersLabel },
    { icon: TbTrophy, value: c.homeStatRewardsValue, label: c.homeStatRewardsLabel },
    { icon: TbShieldCheck, value: c.homeStatFairValue, label: c.homeStatFairLabel },
    { icon: TbWorld, value: c.homeStatTablesValue, label: c.homeStatTablesLabel },
  ];
  const trustPillars: TrustPillar[] = [
    {
      icon: TbShieldCheck,
      title: c.homeTrustFairTitle,
      description: c.homeTrustFairDescription,
    },
    {
      icon: TbEye,
      title: c.homeTrustTransparentTitle,
      description: c.homeTrustTransparentDescription,
    },
    {
      icon: TbLock,
      title: c.homeTrustSecureTitle,
      description: c.homeTrustSecureDescription,
    },
    {
      icon: TbHeart,
      title: c.homeTrustYoursTitle,
      description: c.homeTrustYoursDescription,
    },
  ];

  if (!showGameplayRoutes) {
    return null;
  }

  return (
    <section className="home-overview-text space-y-5 lg:space-y-6">
      <div className="hidden space-y-4 lg:block">
        <div
          id="about"
          className="home-overview-panel home-overview-full-bleed relative aspect-[1844/853] scroll-mt-32 overflow-hidden rounded-[2rem]"
        >
          <div id="rewards" className="pointer-events-none absolute -top-32 h-0 w-0" />
          <div className="absolute inset-0">
            <Image
              src="/assets/home/hero2-pc.png"
              alt={activeSlide.title}
              fill
              priority
              sizes="(min-width: 1024px) 100vw"
              className="home-overview-hero-light object-cover object-center"
            />
            <Image
              src="/assets/home/hero-pc.png"
              alt={activeSlide.title}
              fill
              priority
              sizes="(min-width: 1024px) 100vw"
              className="home-overview-hero-dark object-cover object-center"
            />
          </div>
          <div className="absolute inset-0" style={{ background: 'var(--home-overview-hero-overlay-x)' }} />
          <div className="absolute inset-0" style={{ background: 'var(--home-overview-hero-overlay-y)' }} />

          <div className="relative flex h-full flex-col justify-between gap-6 p-8 xl:p-9">
            <div className="flex items-end">
              <div
                className="max-w-[32rem] pb-2"
                style={{ color: 'var(--home-overview-inverse-text)' }}
              >
                <p className="text-[0.76rem] font-black uppercase tracking-[0.22em] text-[var(--retro-gold)]">
                  {c.homePosterTitle}
                </p>
                <p className="mt-4 max-w-[24rem] text-[2.05rem] font-black leading-[1.04] tracking-[-0.04em] text-[var(--retro-ivory)] xl:text-[2.3rem]">
                  {c.homePosterDescription}
                </p>
                <div className="mt-7 flex flex-wrap gap-3">
                  <Button asChild variant="arcadeDark" size="xl">
                    <Link href="/app/holdem">
                      {c.homePosterPrimary}
                      <TbArrowRight className="h-5 w-5" />
                    </Link>
                  </Button>
                </div>
                <Link
                  href={activeSlide.secondaryHref}
                  className="mt-4 inline-flex items-center gap-2 text-[0.78rem] font-black uppercase tracking-[0.16em] text-[var(--retro-gold)] transition hover:text-[var(--retro-ivory)]"
                >
                  {activeSlide.secondaryLabel}
                  <TbArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          </div>
        </div>

        <div
          id="leaderboard"
          className="home-overview-grid-shell scroll-mt-32 grid gap-[1px] overflow-hidden rounded-[1.55rem] xl:grid-cols-4"
        >
          {metrics.map((metric) => {
            const Icon = metric.icon;
            return (
              <div
                key={metric.label}
                className="home-overview-cell flex items-center gap-3 px-5 py-4"
              >
                <span className="home-overview-inner-surface inline-flex h-12 w-12 items-center justify-center rounded-full text-[var(--retro-gold)]">
                  <Icon className="h-6 w-6" />
                </span>
                <div>
                  <p className="text-[1.75rem] font-black leading-none tracking-[-0.05em]">
                    {metric.value}
                  </p>
                  <p className="home-overview-subtle mt-1.5 text-[0.72rem] font-semibold uppercase tracking-[0.16em]">
                    {metric.label}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        <div
          id="games"
          className="home-overview-panel scroll-mt-32 rounded-[1.8rem] p-5"
        >
          <div className="mb-4 flex items-center justify-between">
            <div>
              <p className="text-[0.72rem] font-black uppercase tracking-[0.16em] text-[var(--retro-violet)]">
                {c.homeExploreTitle}
              </p>
              <h3 className="home-overview-text mt-2 text-[2.35rem] font-black uppercase leading-none tracking-[-0.06em]">
                {c.homeChooseTitle}
              </h3>
            </div>
            <Button
              asChild
              variant="arcadeOutline"
              size="xl"
              className="home-overview-inner-surface !bg-transparent !text-[var(--home-overview-text)] hover:!border-[var(--retro-gold)] hover:!text-[var(--retro-gold)]"
            >
              <Link href="/app/holdem">
                {c.homeChooseViewAll}
                <TbArrowRight className="h-5 w-5" />
              </Link>
            </Button>
          </div>

          <div className="grid gap-4 xl:grid-cols-3">
            {showcaseGames.map((game) => (
              <DesktopGameCard key={game.href} game={game} />
            ))}
          </div>
        </div>

        <div
          id="fairness"
          className="home-overview-grid-shell home-overview-full-bleed relative scroll-mt-32 grid gap-[1px] overflow-hidden rounded-[1.8rem] xl:grid-cols-[1.1fr_1fr_1fr_1fr_1fr]"
        >
          <div id="docs" className="pointer-events-none absolute -top-32 h-0 w-0" />
          <div className="home-overview-cell px-7 py-6">
            <p className="text-[0.76rem] font-black uppercase tracking-[0.18em] text-[var(--retro-gold)]">
              {c.overviewPulseTitle}
            </p>
            <h3 className="mt-3 max-w-[12ch] text-[2.5rem] font-black uppercase leading-[0.92] tracking-[-0.06em]">
              {c.homeTrustTitle}
            </h3>
          </div>

          {trustPillars.map((pillar) => {
            const Icon = pillar.icon;
            return (
              <div key={pillar.title} className="home-overview-cell space-y-4 px-6 py-6">
                <span className="home-overview-inner-surface inline-flex h-12 w-12 items-center justify-center rounded-full text-[var(--retro-gold)]">
                  <Icon className="h-6 w-6" />
                </span>
                <div>
                  <p className="text-[1.05rem] font-black uppercase tracking-[-0.02em]">
                    {pillar.title}
                  </p>
                  <p className="home-overview-muted mt-2 text-sm leading-6">
                    {pillar.description}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="space-y-3 lg:hidden">
        <div className="home-overview-panel rounded-[1.55rem]">
          <div className="flex items-center justify-between px-4 pb-1 pt-4">
            <div>
              <p className="home-overview-text text-[0.7rem] font-black uppercase tracking-[0.16em]">
                {c.homeRewardPulseEyebrow}
              </p>
              <h3 className="home-overview-text mt-2 text-[1.45rem] font-black uppercase leading-none tracking-[-0.05em]">
                {c.homeRewardPulseTitle}
              </h3>
            </div>
            <span className="home-overview-inner-surface inline-flex h-9 w-9 items-center justify-center rounded-full home-overview-text">
              <TbEye className="h-[1.125rem] w-[1.125rem]" />
            </span>
          </div>

          <div className="grid gap-3 px-4 pb-4 pt-1">
            <div className="grid grid-cols-[auto,1fr] items-end gap-3">
              <div>
                <p className="home-overview-subtle text-[0.68rem] font-semibold uppercase tracking-[0.16em]">
                  {c.homeRewardPulseValueLabel}
                </p>
                <p
                  className="mt-2 text-[2.15rem] font-black leading-none tracking-[-0.07em]"
                  style={{ color: 'var(--home-overview-emphasis)' }}
                >
                  {c.homeRewardPulseValue}
                </p>
                <p
                  className="mt-1.5 text-[0.98rem] font-bold"
                  style={{ color: 'var(--home-overview-positive)' }}
                >
                  {c.homeRewardPulseDelta}
                </p>
              </div>
              <RewardPulseChart className="h-24" />
            </div>

            <div className="home-overview-inner-surface grid grid-cols-2 gap-[1px] overflow-hidden rounded-[1.15rem] sm:grid-cols-4">
              {metrics.map((metric) => {
                const Icon = metric.icon;
                return (
                  <div key={metric.label} className="home-overview-cell px-3 py-3 text-center">
                    <span className="home-overview-inner-surface mx-auto inline-flex h-10 w-10 items-center justify-center rounded-full text-[var(--retro-gold)]">
                      <Icon className="h-[1.125rem] w-[1.125rem]" />
                    </span>
                    <p className="mt-2.5 text-[1.18rem] font-black leading-none tracking-[-0.05em]">
                      {metric.value}
                    </p>
                    <p className="home-overview-subtle mt-1.5 text-[0.62rem] font-semibold uppercase leading-4 tracking-[0.1em]">
                      {metric.label}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className="home-overview-panel rounded-[1.55rem] p-4">
          <div className="mb-3.5 flex items-center justify-between">
            <p className="home-overview-text text-[1.45rem] font-black uppercase leading-none tracking-[-0.05em]">
              {c.homeChooseTitle}
            </p>
            <Link
              href="/app/holdem"
              className="inline-flex items-center gap-1 text-[0.72rem] font-black uppercase tracking-[0.16em] text-[var(--retro-gold)]"
            >
              {c.homeChooseViewAll}
              <TbArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="space-y-3">
            {showcaseGames.map((game) => (
              <MobileGameCard key={game.href} game={game} />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
