import Link from 'next/link';
import { redirect } from 'next/navigation';
import {
  TbArrowLeft,
  TbArrowRight,
  TbKey,
  TbLockPassword,
  TbShieldCheck,
} from 'react-icons/tb';
import type { CurrentUserSessionResponse } from '@reward/shared-types/auth';

import { SubmitButton } from '@/app/submit-button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { apiRequestServer } from '@/lib/api/server';
import { getServerTranslations } from '@/lib/i18n/server';
import { AppShellFrame } from '@/modules/app/components/app-shell-frame';
import { buildAppShellProps } from '@/modules/app/server/app-shell-props';

const guestShellSession: CurrentUserSessionResponse = {
  user: {
    id: 0,
    email: 'guest@laststation.local',
    role: 'user',
    emailVerifiedAt: null,
    phoneVerifiedAt: null,
  },
  session: {
    sessionId: 'guest-reset-password',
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

async function resetPasswordAction(formData: FormData) {
  'use server';

  const t = await getServerTranslations();
  const token = String(formData.get('token') ?? '').trim();
  const password = String(formData.get('password') ?? '');

  if (!token || !password) {
    redirect(
      `/reset-password?token=${encodeURIComponent(token)}&error=${encodeURIComponent(
        t('auth.resetTokenMissing')
      )}`
    );
  }

  const result = await apiRequestServer<{ completed: true }>(
    '/auth/password-reset/confirm',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token, password }),
      cache: 'no-store',
    },
    { auth: false }
  );

  if (!result.ok) {
    redirect(
      `/reset-password?token=${encodeURIComponent(token)}&error=${encodeURIComponent(
        result.error?.message ?? t('auth.passwordResetFailed')
      )}`
    );
  }

  redirect('/login?reset=1');
}

export default async function ResetPassword({
  searchParams,
}: {
  searchParams?: Promise<{ token?: string; error?: string }>;
}) {
  const resolvedSearchParams = await searchParams;
  const t = await getServerTranslations();
  const shellProps = buildAppShellProps(t, guestShellSession, '/');
  const token = resolvedSearchParams?.token ?? '';
  const errorMessage = resolvedSearchParams?.error
    ? decodeURIComponent(resolvedSearchParams.error)
    : !token
      ? t('auth.resetTokenMissing')
      : null;

  return (
    <AppShellFrame
      currentSession={guestShellSession}
      {...shellProps}
      mobileTabs={[]}
      forceOverviewHome
    >
      <section className="home-overview-text mx-auto flex w-full max-w-6xl flex-col gap-5 py-8 sm:py-10 lg:py-14">
        <div className="grid gap-5 xl:grid-cols-[1.02fr,0.98fr]">
          <div className="home-overview-panel relative overflow-hidden rounded-[2rem] p-6 sm:p-7 lg:p-8">
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(255,213,61,0.12),transparent_30%),radial-gradient(circle_at_bottom_right,rgba(97,88,255,0.14),transparent_34%)]" />
            <div className="relative flex h-full flex-col gap-6">
              <span className="retro-kicker landing-kicker w-fit border-none">
                <TbLockPassword className="h-4 w-4" />
                {t('auth.passwordResetTitle')}
              </span>

              <div className="space-y-3">
                <h1 className="home-overview-text max-w-[12ch] text-[2.7rem] font-black leading-[0.92] tracking-[-0.06em] sm:text-[3.15rem]">
                  {t('auth.passwordResetTitle')}
                </h1>
                <p className="home-overview-muted max-w-2xl text-base leading-7 sm:text-lg">
                  {t('auth.passwordResetDescription')}
                </p>
              </div>

              <div className="home-overview-grid-shell grid gap-[1px] overflow-hidden rounded-[1.55rem] lg:grid-cols-[1.02fr,0.98fr]">
                <div className="home-overview-cell p-5 sm:p-6">
                  <span className="home-overview-inner-surface inline-flex h-12 w-12 items-center justify-center rounded-full text-[var(--retro-gold)]">
                    <TbShieldCheck className="h-5 w-5" />
                  </span>
                  <p className="home-overview-text mt-4 text-[1.15rem] font-black uppercase tracking-[-0.04em]">
                    {t('common.newPassword')}
                  </p>
                  <p className="home-overview-muted mt-2 text-sm leading-6">
                    {t('auth.passwordResetDescription')}
                  </p>
                </div>

                <div className="home-overview-cell flex flex-col justify-between gap-5 p-5 sm:p-6">
                  <div>
                    <span className="home-overview-inner-surface inline-flex h-12 w-12 items-center justify-center rounded-full text-[var(--retro-gold)]">
                      <TbKey className="h-5 w-5" />
                    </span>
                    <p className="home-overview-text mt-4 text-[1.15rem] font-black uppercase tracking-[-0.04em]">
                      {t('common.signIn')}
                    </p>
                    <p className="home-overview-muted mt-2 text-sm leading-6">
                      {t('auth.forgotPassword')}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-3">
                    <Link href="/forgot-password" className="landing-stage-link inline-flex">
                      <TbArrowLeft className="h-4 w-4" />
                      {t('auth.forgotPassword')}
                    </Link>
                    <Link href="/login" className="landing-stage-link inline-flex">
                      {t('common.signIn')}
                      <TbArrowRight className="h-4 w-4" />
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="home-overview-panel rounded-[2rem] p-1.5 sm:p-2">
            <div className="home-overview-cell rounded-[1.7rem] p-6 sm:p-7">
              <div className="space-y-6">
                <div className="space-y-2">
                  <p className="home-overview-subtle text-[0.72rem] font-semibold uppercase tracking-[0.18em]">
                    {t('common.newPassword')}
                  </p>
                  <h2 className="home-overview-text text-[1.95rem] font-black leading-none tracking-[-0.05em]">
                    {t('auth.passwordResetTitle')}
                  </h2>
                </div>

                <form action={resetPasswordAction} className="space-y-4">
                  <input type="hidden" name="token" value={token} />
                  <div className="space-y-2">
                    <Label htmlFor="password" className="text-[var(--retro-ink)]">
                      {t('common.newPassword')}
                    </Label>
                    <Input
                      id="password"
                      name="password"
                      type="password"
                      autoComplete="new-password"
                      required
                      className="retro-field h-12 border-none px-4 text-base"
                    />
                  </div>

                  {errorMessage && (
                    <p className="retro-feedback-danger rounded-[1rem] px-4 py-3 text-sm">
                      {errorMessage}
                    </p>
                  )}

                  <SubmitButton
                    className="h-12 text-base"
                    loadingLabel={t('common.loading')}
                    idleLabel={t('common.submit')}
                  >
                    {t('auth.passwordResetTitle')}
                  </SubmitButton>
                </form>

                <div className="home-overview-inner-surface rounded-[1.25rem] p-4">
                  <p className="home-overview-muted text-sm leading-6">
                    {t('auth.passwordResetDescription')}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </AppShellFrame>
  );
}
