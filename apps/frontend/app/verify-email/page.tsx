import Link from 'next/link';
import { redirect } from 'next/navigation';
import {
  TbArrowRight,
  TbMailCheck,
  TbShieldCheck,
  TbSparkles,
} from 'react-icons/tb';
import type { CurrentUserSessionResponse } from '@reward/shared-types/auth';

import { SubmitButton } from '@/app/submit-button';
import { apiRequestServer } from '@/lib/api/server';
import { getServerLocale, getServerTranslations } from '@/lib/i18n/server';
import { AppShellFrame } from '@/modules/app/components/app-shell-frame';
import { buildAppShellProps } from '@/modules/app/server/app-shell-props';

const verificationPageCopy = {
  en: {
    stageEyebrow: 'Mailbox handshake',
    stageTitle: 'Verify the inbox before you jump back into the same front-page reward loop.',
    stageDescription:
      'One confirmation restores the security path for protected routes, account recovery, and player-hub access without breaking the landing experience.',
    stats: [
      { label: 'Security', value: 'Inbox confirmed', icon: TbShieldCheck },
      { label: 'Rewards', value: 'Protected routes', icon: TbSparkles },
      { label: 'Access', value: 'Player hub ready', icon: TbMailCheck },
    ],
    formEyebrow: 'Verify email',
    readyTitle: 'Verification token ready',
    readyDescription:
      'Confirm the mailbox once and keep sign-in, recovery, and wallet protection aligned to the same account.',
    homeDescription: 'Return to the public landing page and browse the same live product surface.',
    signInDescription: 'After verification, continue straight into sign in and reopen the player hub.',
  },
  'zh-CN': {
    stageEyebrow: '邮箱握手',
    stageTitle: '先完成邮箱验证，再回到首页同一条奖励与玩法路径。',
    stageDescription:
      '一次确认就能恢复受保护操作、账户找回和玩家中心访问，同时保持和首页一致的产品体验。',
    stats: [
      { label: '安全', value: '邮箱已确认', icon: TbShieldCheck },
      { label: '奖励', value: '受保护入口', icon: TbSparkles },
      { label: '访问', value: '玩家中心待命', icon: TbMailCheck },
    ],
    formEyebrow: '验证邮箱',
    readyTitle: '验证令牌已就绪',
    readyDescription:
      '完成一次邮箱确认后，登录、找回密码和钱包保护都会继续绑定在同一个账号上。',
    homeDescription: '返回公开首页，继续浏览同一套实时玩法和奖励产品界面。',
    signInDescription: '验证完成后，直接继续登录并重新进入玩家中心。',
  },
} as const;

async function verifyEmailAction(formData: FormData) {
  'use server';

  const t = await getServerTranslations();
  const token = String(formData.get('token') ?? '').trim();
  if (!token) {
    redirect(`/verify-email?error=${encodeURIComponent(t('auth.verificationTokenMissing'))}`);
  }

  const result = await apiRequestServer<{ verified: true; email: string }>(
    '/auth/email-verification/confirm',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token }),
      cache: 'no-store',
    },
    { auth: false }
  );

  if (!result.ok) {
    redirect(
      `/verify-email?token=${encodeURIComponent(token)}&error=${encodeURIComponent(
        result.error?.message ?? t('auth.verificationFailed')
      )}`
    );
  }

  redirect('/login?verified=1');
}

export default async function VerifyEmail({
  searchParams,
}: {
  searchParams?: Promise<{ token?: string; error?: string }>;
}) {
  const resolvedSearchParams = await searchParams;
  const locale = await getServerLocale();
  const t = await getServerTranslations();
  const c = verificationPageCopy[locale === 'zh-CN' ? 'zh-CN' : 'en'];
  const token = resolvedSearchParams?.token ?? '';
  const errorMessage = resolvedSearchParams?.error
    ? decodeURIComponent(resolvedSearchParams.error)
    : !token
      ? t('auth.verificationTokenMissing')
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
      sessionId: 'guest-verify-email',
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
          <div className="home-overview-panel relative overflow-hidden rounded-[1.85rem]">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(255,213,61,0.18),transparent_24%),radial-gradient(circle_at_82%_18%,rgba(97,88,255,0.18),transparent_28%),linear-gradient(180deg,rgba(8,18,45,0.98),rgba(8,18,45,0.84))]" />
            <div className="relative flex h-full min-h-[18rem] flex-col justify-between gap-8 p-6 text-[var(--retro-panel-dark-soft-text)] sm:p-7 lg:min-h-[33rem] lg:p-8">
              <div className="max-w-[34rem]">
                <p className="text-[0.72rem] font-black uppercase tracking-[0.22em] text-[#ffd46b]">
                  {c.stageEyebrow}
                </p>
                <h1 className="mt-4 max-w-[13ch] text-[2.4rem] font-black uppercase leading-[0.92] tracking-[-0.06em] sm:text-[2.85rem]">
                  {c.stageTitle}
                </h1>
                <p className="mt-4 max-w-[34rem] text-sm leading-7 text-slate-200 sm:text-base">
                  {c.stageDescription}
                </p>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                {c.stats.map((stat) => {
                  const Icon = stat.icon;

                  return (
                    <div key={stat.label} className="retro-panel-dark-soft rounded-[1.3rem] px-4 py-4">
                      <span className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/12 bg-white/8 text-[var(--retro-gold)]">
                        <Icon className="h-5 w-5" />
                      </span>
                      <p className="mt-4 text-[1.4rem] font-black leading-none tracking-[-0.05em]">
                        {stat.value}
                      </p>
                      <p className="mt-2 text-[0.68rem] font-semibold uppercase tracking-[0.18em] text-slate-300">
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
                <span className="retro-badge retro-badge-violet border-none">
                  {c.formEyebrow}
                </span>
                  <div className="space-y-3">
                    <div className="inline-flex items-center gap-3 text-[var(--home-overview-text)]">
                    <span className="home-overview-inner-surface inline-flex h-12 w-12 items-center justify-center rounded-full text-[var(--retro-gold)]">
                      <TbMailCheck className="h-5 w-5" />
                    </span>
                    <h2 className="text-[2.1rem] font-black uppercase leading-none tracking-[-0.05em] sm:text-[2.3rem]">
                      {t('auth.verifyEmailTitle')}
                    </h2>
                  </div>
                  <p className="home-overview-muted max-w-[34rem] text-base leading-7">
                    {t('auth.verifyEmailDescription')}
                  </p>
                </div>
              </div>

              <form action={verifyEmailAction} className="space-y-4">
                <input type="hidden" name="token" value={token} />
                {errorMessage ? (
                  <p className="retro-feedback-danger rounded-[1rem] px-4 py-3 text-sm">
                    {errorMessage}
                  </p>
                ) : (
                  <div className="home-overview-inner-surface rounded-[1.25rem] px-4 py-4">
                    <p className="text-sm font-black uppercase tracking-[0.14em] text-[var(--home-overview-text)]">
                      {c.readyTitle}
                    </p>
                    <p className="home-overview-subtle mt-2 text-sm leading-6">
                      {c.readyDescription}
                    </p>
                  </div>
                )}
                <SubmitButton
                  loadingLabel={t('common.loading')}
                  idleLabel={t('common.submit')}
                >
                  {t('auth.verifyEmailAction')}
                </SubmitButton>
              </form>

              <div className="home-overview-inner-surface grid gap-[1px] overflow-hidden rounded-[1.25rem]">
                <Link
                  href="/login"
                  className="home-overview-cell flex items-center justify-between gap-4 px-4 py-4 transition hover:text-[#f1681f]"
                >
                  <div>
                    <p className="text-sm font-black uppercase tracking-[0.14em]">
                      {t('common.signIn')}
                    </p>
                    <p className="home-overview-subtle mt-1 text-sm leading-6">
                      {c.signInDescription}
                    </p>
                  </div>
                  <span className="home-overview-inner-surface inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[var(--home-overview-text)]">
                    <TbArrowRight className="h-4 w-4" />
                  </span>
                </Link>

                <Link
                  href="/"
                  className="home-overview-cell flex items-center justify-between gap-4 px-4 py-4 transition hover:text-[#f1681f]"
                >
                  <div>
                    <p className="text-sm font-black uppercase tracking-[0.14em]">
                      {t('app.navHome')}
                    </p>
                    <p className="home-overview-subtle mt-1 text-sm leading-6">
                      {c.homeDescription}
                    </p>
                  </div>
                  <span className="home-overview-inner-surface inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[var(--home-overview-text)]">
                    <TbArrowRight className="h-4 w-4" />
                  </span>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </AppShellFrame>
  );
}
