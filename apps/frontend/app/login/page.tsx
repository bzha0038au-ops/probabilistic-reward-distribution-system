import Link from 'next/link';
import {
  TbArrowRight,
  TbCards,
  TbLogin2,
  TbShieldCheck,
  TbWallet,
} from 'react-icons/tb';
import type { CurrentUserSessionResponse } from '@reward/shared-types/auth';

import { LoginForm } from '@/components/login-form';
import { getServerLocale, getServerTranslations } from '@/lib/i18n/server';
import { AppShellFrame } from '@/modules/app/components/app-shell-frame';
import { buildAppShellProps } from '@/modules/app/server/app-shell-props';

const loginPageCopy = {
  en: {
    stageEyebrow: 'Player access',
    stageTitle: 'Return to the same wallet, tables, and reward feed from the front page.',
    stageDescription:
      'Sign in through the same landing experience and jump straight back into the live player hub.',
    stats: [
      { label: 'Wallet', value: 'Ledger-backed', icon: TbWallet },
      { label: 'Fairness', value: 'Proof-first', icon: TbShieldCheck },
      { label: 'Tables', value: "Hold'em + Blackjack", icon: TbCards },
    ],
    createAccountDescription: 'Create a new player account and unlock the full hub.',
    recoverAccessDescription: 'Reset the password and restore access to the same account.',
  },
  'zh-CN': {
    stageEyebrow: '玩家入口',
    stageTitle: '从首页同一条路径回到你的钱包、牌桌和奖励动态。',
    stageDescription: '登录后直接回到同一个玩家中心，账户、玩法和奖励上下文保持一致。',
    stats: [
      { label: '钱包', value: '账本驱动', icon: TbWallet },
      { label: '公平性', value: '证明优先', icon: TbShieldCheck },
      { label: '牌桌', value: '德州 + 二十一点', icon: TbCards },
    ],
    createAccountDescription: '创建新的玩家账号并进入完整的产品首页与账户中心。',
    recoverAccessDescription: '重置密码，恢复同一账号下的钱包与玩法访问。',
  },
} as const;

export default async function Login({
  searchParams,
}: {
  searchParams?: Promise<{
    callbackUrl?: string;
    error?: string;
    registered?: string;
    verified?: string;
    reset?: string;
  }>;
}) {
  const resolvedSearchParams = await searchParams;
  const locale = await getServerLocale();
  const t = await getServerTranslations();
  const c = loginPageCopy[locale === 'zh-CN' ? 'zh-CN' : 'en'];
  const error = resolvedSearchParams?.error;
  const errorMessage =
    error === 'CredentialsSignin'
      ? t('auth.invalidCredentials')
      : error
        ? decodeURIComponent(error)
        : null;
  const noticeMessage =
    resolvedSearchParams?.registered === '1'
      ? t('auth.registrationSuccess')
      : resolvedSearchParams?.verified === '1'
        ? t('auth.verificationSuccess')
      : resolvedSearchParams?.reset === '1'
          ? t('auth.passwordResetSuccess')
          : null;
  const guestSession: CurrentUserSessionResponse = {
    user: {
      id: 0,
      email: 'guest@laststation.local',
      role: 'user',
      emailVerifiedAt: null,
      phoneVerifiedAt: null,
    },
    session: {
      sessionId: 'guest-login',
      kind: 'user',
      role: 'user',
      ip: null,
      userAgent: null,
      createdAt: '2026-05-04T00:00:00.000Z',
      lastSeenAt: '2026-05-04T00:00:00.000Z',
      expiresAt: '2099-01-01T00:00:00.000Z',
      current: false,
    },
    legal: {
      requiresAcceptance: false,
      items: [],
    },
  };
  const shellProps = {
    ...buildAppShellProps(t, guestSession, '/'),
    railPrimary: [],
    railSecondary: [],
    mobileTabs: [],
  };

  return (
    <AppShellFrame
      currentSession={guestSession}
      forceOverviewHome
      {...shellProps}
    >
      <section className="flex min-h-[calc(var(--app-height)-6rem)] items-center py-6 sm:py-8 lg:py-12">
        <div className="grid w-full gap-4 lg:grid-cols-[minmax(0,1.08fr)_minmax(0,0.92fr)] lg:gap-6">
          <div className="home-overview-panel relative hidden overflow-hidden rounded-[1.85rem] lg:block">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(255,213,61,0.18),transparent_24%),radial-gradient(circle_at_82%_18%,rgba(97,88,255,0.18),transparent_28%),linear-gradient(180deg,rgba(8,18,45,0.98),rgba(8,18,45,0.84))]" />
            <div className="relative flex h-full min-h-[18rem] flex-col justify-between gap-8 p-6 text-[var(--retro-panel-dark-soft-text)] sm:p-7 lg:min-h-[33rem] lg:p-8">
              <div className="max-w-[34rem]">
                <p className="text-[0.72rem] font-black uppercase tracking-[0.22em] text-[var(--retro-gold)]">
                  {c.stageEyebrow}
                </p>
                <h1 className="mt-4 max-w-[12ch] text-[2.4rem] font-black uppercase leading-[0.92] tracking-[-0.06em] sm:text-[2.85rem]">
                  {c.stageTitle}
                </h1>
                <p className="retro-panel-dark-soft-copy mt-4 max-w-[32rem] text-sm leading-7 sm:text-base">
                  {c.stageDescription}
                </p>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                {c.stats.map((stat) => {
                  const Icon = stat.icon;

                  return (
                    <div
                      key={stat.label}
                      className="retro-panel-dark-soft rounded-[1.3rem] px-4 py-4"
                    >
                      <span className="user-shell-glyph inline-flex h-11 w-11 items-center justify-center rounded-full text-[var(--retro-gold)]">
                        <Icon className="h-5 w-5" />
                      </span>
                      <p className="mt-4 text-[1.4rem] font-black leading-none tracking-[-0.05em]">
                        {stat.value}
                      </p>
                      <p className="retro-panel-dark-soft-copy mt-2 text-[0.68rem] font-semibold uppercase tracking-[0.18em]">
                        {stat.label}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="home-overview-panel rounded-[1.85rem] p-5 sm:p-6 lg:p-7">
            <div className="space-y-6">
              <div className="space-y-3">
                <div className="space-y-3">
                  <div className="inline-flex items-center gap-3 text-[var(--home-overview-text)]">
                    <span className="home-overview-inner-surface inline-flex h-12 w-12 items-center justify-center rounded-full text-[var(--retro-gold)]">
                      <TbLogin2 className="h-5 w-5" />
                    </span>
                    <h2 className="text-[2.1rem] font-black uppercase leading-none tracking-[-0.05em] sm:text-[2.3rem]">
                      {t('auth.loginTitle')}
                    </h2>
                  </div>
                  <p className="home-overview-muted max-w-[34rem] text-base leading-7">
                    {t('auth.loginDescription')}
                  </p>
                </div>
              </div>

              <LoginForm
                emailLabel={t('common.email')}
                passwordLabel={t('common.password')}
                emailPlaceholder={t('common.emailPlaceholder')}
                submitLabel={t('common.signIn')}
                loadingLabel={t('common.loading')}
                idleLabel={t('common.submit')}
                requestFailedMessage={t('auth.loginFailed')}
                noticeMessage={noticeMessage}
                initialErrorMessage={errorMessage}
                redirectTo={resolvedSearchParams?.callbackUrl ?? '/'}
              />

              <div className="home-overview-inner-surface grid gap-[1px] overflow-hidden rounded-[1.25rem]">
                <Link
                  href="/register"
                  className="home-overview-cell flex items-center justify-between gap-4 px-4 py-4 transition hover:text-[var(--retro-gold)]"
                >
                  <div>
                    <p className="text-sm font-black uppercase tracking-[0.14em]">
                      {t('common.signUp')}
                    </p>
                    <p className="home-overview-subtle mt-1 text-sm leading-6">
                      {c.createAccountDescription}
                    </p>
                  </div>
                  <span className="home-overview-inner-surface inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[var(--home-overview-text)]">
                    <TbArrowRight className="h-4 w-4" />
                  </span>
                </Link>

                <Link
                  href="/forgot-password"
                  className="home-overview-cell flex items-center justify-between gap-4 px-4 py-4 transition hover:text-[var(--retro-gold)]"
                >
                  <div>
                    <p className="text-sm font-black uppercase tracking-[0.14em]">
                      {t('auth.forgotPassword')}
                    </p>
                    <p className="home-overview-subtle mt-1 text-sm leading-6">
                      {c.recoverAccessDescription}
                    </p>
                  </div>
                  <span className="home-overview-inner-surface inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[var(--home-overview-text)]">
                    <TbArrowRight className="h-4 w-4" />
                  </span>
                </Link>
              </div>

              <p className="home-overview-subtle text-sm">
                {t('auth.noAccount')} {' '}
                <Link
                  href="/register"
                  className="font-semibold text-[var(--retro-orange)] transition hover:text-[var(--retro-violet)]"
                >
                  {t('common.signUp')}
                </Link>
              </p>
            </div>
          </div>
        </div>
      </section>
    </AppShellFrame>
  );
}
