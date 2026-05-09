import Image from 'next/image';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import type { CurrentLegalDocumentsResponse } from '@reward/shared-types/legal';
import { TbFileCheck, TbRosetteDiscountCheck, TbShieldCheck } from 'react-icons/tb';

import { SubmitButton } from '@/app/submit-button';
import { LocaleSwitcher } from '@/components/locale-switcher';
import { USER_API_ROUTES } from '@/lib/api/user';
import { apiRequestServer } from '@/lib/api/server';
import { getServerTranslations } from '@/lib/i18n/server';
import { requireCurrentUserSession } from '@/modules/app/server/current-session';
import { LandingThemeToggle } from '@/modules/marketing/components/theme-toggle';

const formatLegalSlug = (slug: string) =>
  slug
    .split(/[-_]/g)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');

async function loadCurrentLegalDocuments() {
  return apiRequestServer<CurrentLegalDocumentsResponse>(
    USER_API_ROUTES.legal.current,
    { cache: 'no-store' },
    { auth: false },
  );
}

async function acceptLegalAction(formData: FormData) {
  'use server';

  const t = await getServerTranslations();
  const documentsResult = await loadCurrentLegalDocuments();
  if (!documentsResult.ok) {
    redirect(`/legal?error=${encodeURIComponent(t('legal.loadFailed'))}`);
  }

  const documents = documentsResult.data.items;
  for (const document of documents) {
    if (formData.get(`accept:${document.id}`) !== 'on') {
      redirect(`/legal?error=${encodeURIComponent(t('legal.required'))}`);
    }
  }

  const result = await apiRequestServer(USER_API_ROUTES.legal.acceptances, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      acceptances: documents.map((document) => ({
        slug: document.slug,
        version: document.version,
      })),
    }),
  });

  if (!result.ok) {
    redirect(
      `/legal?error=${encodeURIComponent(
        result.error?.message ?? t('legal.acceptFailed'),
      )}`,
    );
  }

  redirect('/');
}

export default async function LegalPage({
  searchParams,
}: {
  searchParams?: Promise<{ error?: string }>;
}) {
  const resolvedSearchParams = await searchParams;
  const t = await getServerTranslations();
  const currentSession = await requireCurrentUserSession();
  if (!currentSession.legal.requiresAcceptance) {
    redirect('/');
  }

  const documentsResult = await loadCurrentLegalDocuments();
  const documents = documentsResult.ok ? documentsResult.data.items : [];
  const errorMessage = resolvedSearchParams?.error
    ? decodeURIComponent(resolvedSearchParams.error)
    : !documentsResult.ok
      ? t('legal.loadFailed')
      : null;
  const signedInLabel = t('app.signedInAs', {
    email: currentSession.user.email,
  });

  return (
    <div className="landing-shell home-overview-shell min-h-app-screen text-[var(--landing-text)]">
      <header className="home-shell-header sticky top-0 z-40 border-b-2 border-[var(--landing-nav-shell-border)] bg-[var(--landing-nav-shell-bg)] backdrop-blur-xl">
        <div className="page-safe-x mx-auto flex w-full max-w-[1600px] flex-wrap items-center justify-between gap-3 py-3 lg:h-24 lg:flex-nowrap lg:gap-6 lg:py-0">
          <div className="flex min-w-0 items-center gap-4 lg:gap-6">
            <Link
              href="/"
              className="inline-flex shrink-0 items-center gap-3 rounded-[1rem] px-0 py-0 text-[#fff7e8] transition"
            >
              <span className="relative h-10 w-10 shrink-0 overflow-hidden rounded-[0.85rem] lg:h-12 lg:w-12 lg:rounded-[0.9rem]">
                <Image
                  src="/assets/home/icon.png"
                  alt=""
                  fill
                  sizes="48px"
                  className="object-cover"
                />
              </span>
              <span className="text-[1.3rem] font-black uppercase leading-none tracking-[-0.05em] sm:text-[1.7rem] lg:text-[2.2rem]">
                <span className="home-brand-primary">Last</span>{' '}
                <span className="home-brand-accent">Station</span>
              </span>
            </Link>

            <span className="landing-nav-link hidden gap-2 md:inline-flex">
              <TbFileCheck aria-hidden="true" className="h-4 w-4" />
              {t('legal.submit')}
            </span>
          </div>

          <div className="flex w-full items-center justify-end gap-3 lg:w-auto">
            <LocaleSwitcher
              variant="compact"
              containerClassName="flex"
              triggerClassName="!border-[var(--landing-nav-control-border)] !bg-[var(--landing-nav-control-bg)] !px-3 !py-2 !text-[0.76rem] !text-[var(--landing-nav-control-text)] hover:!border-[var(--landing-nav-control-hover-border)] hover:!bg-[var(--landing-nav-control-hover-bg)] hover:!text-[var(--landing-nav-link-hover-text)] sm:!px-4 sm:!text-[0.82rem]"
              menuClassName="border-[var(--landing-nav-control-border)] bg-[var(--landing-nav-menu-bg)] text-[var(--landing-nav-control-text)]"
              optionClassName="hover:bg-[var(--landing-nav-menu-option-hover-bg)] disabled:bg-[var(--landing-nav-menu-option-active-bg)] disabled:text-[var(--landing-nav-menu-option-active-text)]"
            />
            <LandingThemeToggle
              lightLabel={t('marketing.nav.themeLight')}
              darkLabel={t('marketing.nav.themeDark')}
            />
          </div>
        </div>
      </header>

      <main className="page-safe-x page-safe-y mx-auto w-full max-w-[1600px]">
        <div className="grid gap-6 xl:grid-cols-[0.82fr,1.18fr]">
          <section>
            <div className="landing-stage-panel rounded-[2rem] p-6 lg:p-8">
              <span className="retro-kicker landing-kicker w-fit border-none">
                <TbShieldCheck aria-hidden="true" className="h-4 w-4" />
                {t('app.shellTitle')}
              </span>

              <h1 className="mt-5 max-w-[14ch] text-[2.9rem] font-black uppercase leading-[0.92] tracking-[-0.06em] text-[var(--landing-stage-panel-text)] lg:text-[3.6rem]">
                {t('legal.title')}
              </h1>

              <p className="landing-stage-copy mt-4 max-w-2xl text-base leading-7 lg:text-[1.05rem]">
                {t('legal.description')}
              </p>

              <div className="landing-stage-surface mt-6 rounded-[1.35rem] px-4 py-4">
                <p className="inline-flex items-center gap-2 text-[0.72rem] font-black uppercase tracking-[0.18em] text-[var(--retro-gold)]">
                  <TbRosetteDiscountCheck aria-hidden="true" className="h-4 w-4" />
                  {t('app.shellTitle')}
                </p>
                <p className="mt-2 break-all text-base font-semibold text-[var(--landing-stage-panel-text)]">
                  {signedInLabel}
                </p>
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {documents.length > 0 ? (
                  documents.map((document) => (
                    <div
                      key={document.id}
                      className="landing-stage-surface rounded-[1.35rem] px-4 py-4"
                    >
                      <p className="text-[0.72rem] font-black uppercase tracking-[0.18em] text-[var(--retro-gold)]">
                        {t('legal.versionLabel', { version: document.version })}
                      </p>
                      <p className="mt-2 text-lg font-black tracking-[-0.03em] text-[var(--landing-stage-panel-text)]">
                        {formatLegalSlug(document.slug)}
                      </p>
                    </div>
                  ))
                ) : (
                  <div className="landing-stage-surface rounded-[1.35rem] px-4 py-4 sm:col-span-2">
                    <p className="text-sm leading-6 text-[var(--landing-stage-panel-text)]">
                      {t('legal.required')}
                    </p>
                  </div>
                )}
              </div>
            </div>
          </section>

          <form action={acceptLegalAction} className="space-y-5">
            {errorMessage ? (
              <div className="landing-surface-panel rounded-[1.45rem] border-[var(--retro-orange)] bg-[linear-gradient(180deg,rgba(255,244,238,0.98),rgba(255,235,227,0.94))] px-5 py-4 text-sm font-semibold text-[var(--retro-ink)]">
                {errorMessage}
              </div>
            ) : null}

            <section className="home-overview-grid-shell overflow-hidden rounded-[1.85rem]">
              <div className="home-overview-cell border-b border-[var(--home-overview-divider)] px-5 py-5 lg:px-6">
                <p className="text-[0.72rem] font-black uppercase tracking-[0.16em] text-[#a278ff]">
                  {t('legal.title')}
                </p>
                <h2 className="home-overview-text mt-2 text-[1.75rem] font-black uppercase leading-none tracking-[-0.05em]">
                  {t('legal.submit')}
                </h2>
                <p className="home-overview-muted mt-3 max-w-3xl text-sm leading-6">
                  {t('legal.required')}
                </p>
              </div>

              <div className="space-y-[1px] bg-[var(--home-overview-divider)]">
                {documents.length > 0 ? (
                  documents.map((document) => (
                    <div
                      key={document.id}
                      className="home-overview-cell px-5 py-5 lg:px-6"
                    >
                      <div className="flex flex-col gap-4">
                        <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                          <div>
                            <p className="home-overview-text text-[1.1rem] font-black uppercase tracking-[-0.03em]">
                              {formatLegalSlug(document.slug)}
                            </p>
                            <p className="home-overview-subtle mt-1 text-[0.72rem] font-semibold uppercase tracking-[0.16em]">
                              {t('legal.versionLabel', { version: document.version })}
                            </p>
                          </div>

                          <span className="home-overview-inner-surface inline-flex w-fit items-center rounded-full px-3 py-2 text-[0.72rem] font-black uppercase tracking-[0.16em] text-[#f1681f]">
                            {t('legal.submit')}
                          </span>
                        </div>

                        <div className="home-overview-inner-surface rounded-[1.35rem] p-4 lg:p-5">
                          <div
                            className="prose prose-sm max-h-80 max-w-none overflow-y-auto pr-1 text-[var(--home-overview-muted)] prose-headings:text-[var(--home-overview-text)] prose-strong:text-[var(--home-overview-text)] prose-a:text-[var(--retro-orange)]"
                            dangerouslySetInnerHTML={{ __html: document.html }}
                          />
                        </div>

                        <label className="home-overview-inner-surface flex items-start gap-3 rounded-[1.2rem] px-4 py-4 text-sm text-[var(--home-overview-text)]">
                          <input
                            type="checkbox"
                            name={`accept:${document.id}`}
                            className="mt-1 h-4 w-4 rounded border-[var(--home-overview-divider)] accent-[var(--retro-orange)]"
                            required
                          />
                          <span className="leading-6">
                            {t('legal.checkboxLabel', {
                              slug: formatLegalSlug(document.slug),
                              version: document.version,
                            })}
                          </span>
                        </label>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="home-overview-cell px-5 py-6 lg:px-6">
                    <p className="home-overview-muted text-sm leading-6">
                      {t('legal.loadFailed')}
                    </p>
                  </div>
                )}
              </div>

              <div className="home-overview-cell px-5 py-5 lg:px-6">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                  <p className="home-overview-muted max-w-2xl text-sm leading-6">
                    {t('legal.required')}
                  </p>
                  <SubmitButton
                    loadingLabel={t('common.loading')}
                    idleLabel={t('legal.submit')}
                    className="sm:w-auto sm:min-w-[17rem]"
                  >
                    {t('legal.submit')}
                  </SubmitButton>
                </div>
              </div>
            </section>
          </form>
        </div>
      </main>
    </div>
  );
}
