import Image from 'next/image';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import {
  TbArrowRight,
  TbChecklist,
  TbRosetteDiscountCheck,
  TbShieldCheck,
  TbSparkles,
  TbWallet,
} from 'react-icons/tb';
import type { RegisterResponse } from '@reward/shared-types/auth';
import type { CurrentLegalDocumentsResponse } from '@reward/shared-types/legal';

import { SubmitButton } from '@/app/submit-button';
import { AuthPageShell } from '@/components/auth-page-shell';
import { RegisterDeviceFingerprintField } from '@/components/register-device-fingerprint-field';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { apiRequestServer } from '@/lib/api/server';
import { USER_API_ROUTES } from '@/lib/api/user';
import { getServerLocale, getServerTranslations } from '@/lib/i18n/server';

const registerExperienceCopy = {
  en: {
    heroEyebrow: 'Player onboarding',
    heroTitle:
      'Enter the same wallet, rewards, and live-table hub shown on the homepage.',
    heroDescription:
      'Registration now follows the same visual lane as the public home surface: account setup on the left, active legal review on the right, and the player product waiting behind one sign-in.',
    heroStats: [
      { label: 'Wallet lane', value: 'Ledger-backed access' },
      { label: 'Reward path', value: 'Draws · missions · tables' },
      { label: 'Trust path', value: 'Email · legal · security' },
    ],
    formEyebrow: 'Account setup',
    stepsEyebrow: 'What happens next',
    stepsTitle: 'Your first login lands in the same player hub.',
    stepsDescription:
      'The account starts with one secure identity and carries its wallet, fairness trail, and table access into the main product.',
    steps: [
      'Submit email, password, and date of birth.',
      'Review each active legal document on this page.',
      'Return to sign in as soon as registration succeeds.',
    ],
    reviewEyebrow: 'Active review',
    reviewTitle: 'Accept the current documents before entry.',
    reviewDescription:
      'The registration action only completes after every active legal record is confirmed.',
    referralLabel: 'Referral attached',
  },
  'zh-CN': {
    heroEyebrow: '玩家注册入口',
    heroTitle: '进入和首页同一套钱包、奖励与实时牌桌中枢。',
    heroDescription:
      '注册页改成与首页一致的视觉路径: 左侧完成账户建立，右侧完成当前条款确认，提交后回到同一个玩家产品。',
    heroStats: [
      { label: '钱包路径', value: '账本驱动接入' },
      { label: '奖励路径', value: '抽奖 · 任务 · 牌桌' },
      { label: '信任路径', value: '邮箱 · 条款 · 安全' },
    ],
    formEyebrow: '账户设置',
    stepsEyebrow: '完成后会得到什么',
    stepsTitle: '首次登录会进入与首页一致的玩家中心。',
    stepsDescription:
      '账户建立后，会带着同一份钱包、可验证公平轨迹和玩法访问权限进入主产品。',
    steps: [
      '填写邮箱、密码和出生日期。',
      '阅读并接受本页所有当前生效文档。',
      '注册完成后返回登录进入玩家中心。',
    ],
    reviewEyebrow: '条款审阅',
    reviewTitle: '进入前先确认当前生效文档。',
    reviewDescription:
      '只有当所有当前文档都被勾选接受后，注册提交流程才会完成。',
    referralLabel: '邀请关系已附带',
  },
} as const;

const heroStatIcons = [TbWallet, TbSparkles, TbShieldCheck] as const;

const formatLegalSlug = (slug: string) =>
  slug
    .split(/[-_]/g)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');

const parseReferrerId = (
  value: FormDataEntryValue | string | null | undefined,
) => {
  const raw = String(value ?? '').trim();
  if (raw === '') {
    return null;
  }

  const parsed = Number(raw);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    return null;
  }

  return parsed;
};

async function loadCurrentLegalDocuments() {
  return apiRequestServer<CurrentLegalDocumentsResponse>(
    USER_API_ROUTES.legal.current,
    { cache: 'no-store' },
    { auth: false },
  );
}

async function registerAction(formData: FormData) {
  'use server';

  const t = await getServerTranslations();
  const email = String(formData.get('email') ?? '').toLowerCase();
  const password = String(formData.get('password') ?? '');
  const birthDate = String(formData.get('birthDate') ?? '').trim();
  const deviceFingerprint = String(formData.get('deviceFingerprint') ?? '').trim();
  const referrerId = parseReferrerId(formData.get('referrerId'));
  const legalDocumentsResult = await loadCurrentLegalDocuments();

  if (!email || !password || !birthDate) {
    redirect(`/register?error=${encodeURIComponent(t('auth.missingFields'))}`);
  }

  if (!legalDocumentsResult.ok) {
    redirect(
      `/register?error=${encodeURIComponent(t('auth.legalLoadFailed'))}`,
    );
  }

  const legalDocuments = legalDocumentsResult.data.items;
  for (const document of legalDocuments) {
    if (formData.get(`accept:${document.id}`) !== 'on') {
      redirect(
        `/register?error=${encodeURIComponent(t('auth.legalRequired'))}`,
      );
    }
  }

  const result = await apiRequestServer<RegisterResponse>(
    USER_API_ROUTES.auth.register,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email,
        password,
        birthDate,
        ...(deviceFingerprint ? { deviceFingerprint } : {}),
        ...(referrerId ? { referrerId } : {}),
        legalAcceptances: legalDocuments.map((document) => ({
          slug: document.slug,
          version: document.version,
        })),
      }),
    },
  );

  if (!result.ok) {
    const message = result.error?.message ?? t('auth.registerFailed');
    redirect(`/register?error=${encodeURIComponent(message)}`);
  }

  redirect('/login?registered=1');
}

export default async function Register({
  searchParams,
}: {
  searchParams?: Promise<{ error?: string; ref?: string; referrerId?: string }>;
}) {
  return <RegisterPage searchParams={await searchParams} />;
}

async function RegisterPage({
  searchParams,
}: {
  searchParams?: { error?: string; ref?: string; referrerId?: string };
}) {
  const [locale, pageT, legalDocumentsResult] = await Promise.all([
    getServerLocale(),
    getServerTranslations(),
    loadCurrentLegalDocuments(),
  ]);
  const copy =
    registerExperienceCopy[locale === 'zh-CN' ? 'zh-CN' : 'en'];
  const errorMessage = searchParams?.error
    ? decodeURIComponent(searchParams.error)
    : null;
  const referrerId = parseReferrerId(
    searchParams?.referrerId ?? searchParams?.ref,
  );
  const legalDocuments = legalDocumentsResult.ok
    ? legalDocumentsResult.data.items
    : [];
  const legalLoadError = legalDocumentsResult.ok
    ? null
    : pageT('auth.legalLoadFailed');

  return (
    <AuthPageShell>
      <div className="w-full max-w-6xl space-y-6">
        <Card className="retro-panel-dark relative overflow-hidden rounded-[2.35rem] border-none">
          <CardContent className="relative overflow-hidden p-0">
            <div className="absolute inset-0">
              <Image
                src="/assets/home/hero2-pc.png"
                alt=""
                fill
                priority
                sizes="(min-width: 1280px) 1200px, 100vw"
                className="object-cover object-center opacity-80"
              />
            </div>
            <div className="absolute inset-0 bg-[linear-gradient(110deg,rgba(8,11,27,0.82)_0%,rgba(8,11,27,0.74)_42%,rgba(8,11,27,0.92)_100%)]" />
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(255,213,61,0.22),transparent_26%),radial-gradient(circle_at_80%_20%,rgba(97,88,255,0.16),transparent_24%)]" />

            <div className="relative grid gap-6 p-6 md:p-8 xl:grid-cols-[1.08fr,0.92fr] xl:items-end">
              <div className="max-w-3xl space-y-4">
                <span className="retro-badge retro-badge-gold border-none">
                  {copy.heroEyebrow}
                </span>
                <h1 className="text-[2.4rem] font-black leading-[0.94] tracking-[-0.05em] text-[var(--retro-panel-dark-soft-text)] md:text-[3rem]">
                  {copy.heroTitle}
                </h1>
                <p className="max-w-2xl text-base leading-7 text-slate-200">
                  {copy.heroDescription}
                </p>

                <div className="flex flex-wrap gap-3">
                  <Link
                    href="/login"
                    className="inline-flex items-center gap-2 rounded-full border-2 border-[var(--retro-gold)] bg-[var(--retro-gold)] px-5 py-3 text-sm font-black uppercase tracking-[0.14em] text-[var(--retro-ink)] shadow-[4px_4px_0px_0px_rgba(7,8,20,0.92)] transition hover:translate-x-[1px] hover:translate-y-[1px] hover:shadow-[2px_2px_0px_0px_rgba(7,8,20,0.92)]"
                  >
                    {pageT('common.signIn')}
                    <TbArrowRight className="h-4 w-4" />
                  </Link>

                  <span className="retro-panel-dark-soft inline-flex items-center gap-2 rounded-full px-4 py-3 text-xs font-semibold uppercase tracking-[0.18em] text-slate-200">
                    {pageT('auth.legalSectionTitle')}
                  </span>
                </div>
              </div>

              <div className="grid gap-3 md:grid-cols-3 xl:grid-cols-1">
                {copy.heroStats.map((stat, index) => {
                  const Icon = heroStatIcons[index] ?? TbSparkles;

                  return (
                    <div key={stat.label} className="retro-panel-dark-soft rounded-[1.45rem] p-4">
                      <p className="inline-flex items-center gap-2 text-xs font-black uppercase tracking-[0.18em] text-[var(--retro-gold)]">
                        <Icon className="h-4 w-4" />
                        {stat.label}
                      </p>
                      <p className="mt-2 text-lg font-black tracking-[-0.03em] text-[var(--retro-panel-dark-soft-text)]">
                        {stat.value}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          </CardContent>
        </Card>

        <form
          action={registerAction}
          className="grid gap-6 xl:grid-cols-[0.84fr,1.16fr]"
        >
          <RegisterDeviceFingerprintField />
          {referrerId ? (
            <input type="hidden" name="referrerId" value={referrerId} />
          ) : null}

          <div className="space-y-6">
            <Card className="retro-panel-featured overflow-hidden rounded-[2rem] border-none">
              <CardContent className="retro-ivory-surface relative p-6 md:p-8">
                <div className="pointer-events-none absolute inset-0 retro-dot-overlay opacity-15" />
                <div className="relative space-y-6">
                  <CardHeader className="space-y-3 px-0 pt-0">
                    <span className="retro-badge retro-badge-violet w-fit border-none">
                      <TbSparkles className="h-4 w-4" />
                      {copy.formEyebrow}
                    </span>
                    <div className="space-y-2">
                      <CardTitle className="text-[2.3rem] tracking-[-0.05em] text-[var(--retro-ink)]">
                        {pageT('auth.registerTitle')}
                      </CardTitle>
                      <CardDescription className="user-shell-muted-text text-base leading-7">
                        {pageT('auth.registerDescription')}
                      </CardDescription>
                    </div>
                  </CardHeader>

                  {errorMessage ? (
                    <p className="retro-feedback-danger rounded-[1rem] px-4 py-3 text-sm">
                      {errorMessage}
                    </p>
                  ) : null}
                  {legalLoadError ? (
                    <p className="retro-feedback-warning rounded-[1rem] px-4 py-3 text-sm">
                      {legalLoadError}
                    </p>
                  ) : null}

                  <div className="grid gap-5 md:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="email" className="text-[var(--retro-ink)]">
                        {pageT('common.email')}
                      </Label>
                      <Input
                        id="email"
                        name="email"
                        type="email"
                        placeholder={pageT('common.emailPlaceholder')}
                        autoComplete="email"
                        required
                        className="retro-field h-12 border-none px-4 text-base"
                      />
                    </div>

                    <div className="space-y-2">
                      <Label
                        htmlFor="password"
                        className="text-[var(--retro-ink)]"
                      >
                        {pageT('common.password')}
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

                    <div className="space-y-2 md:col-span-2">
                      <Label
                        htmlFor="birthDate"
                        className="text-[var(--retro-ink)]"
                      >
                        {pageT('common.birthDate')}
                      </Label>
                      <Input
                        id="birthDate"
                        type="date"
                        name="birthDate"
                        required
                        className="retro-field h-12 border-none px-4 text-base"
                      />
                    </div>
                  </div>

                  <div className="user-shell-soft-panel rounded-[1.3rem] px-5 py-4">
                    <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--retro-orange)]">
                      {pageT('auth.legalSectionTitle')}
                    </p>
                    <p className="user-shell-muted-text mt-2 text-sm leading-6">
                      {pageT('auth.legalSectionDescription')}
                    </p>
                  </div>

                  <SubmitButton
                    loadingLabel={pageT('common.loading')}
                    idleLabel={pageT('common.submit')}
                    className="h-12 text-sm uppercase tracking-[0.14em]"
                  >
                    {pageT('common.createAccount')}
                  </SubmitButton>

                  <p className="user-shell-muted-text text-sm">
                    {pageT('auth.haveAccount')}{' '}
                    <Link
                      href="/login"
                      className="inline-flex items-center gap-1 font-semibold text-[var(--retro-orange)] transition hover:text-[var(--retro-violet)]"
                    >
                      <TbArrowRight className="h-4 w-4" />
                      {pageT('common.signIn')}
                    </Link>
                  </p>
                </div>
              </CardContent>
            </Card>

            <Card className="retro-panel overflow-hidden rounded-[1.85rem] border-none">
              <CardContent className="space-y-5 p-6">
                <div className="space-y-3">
                  <span className="retro-badge retro-badge-gold border-none">
                    <TbRosetteDiscountCheck className="h-4 w-4" />
                    {copy.stepsEyebrow}
                  </span>
                  <div className="space-y-2">
                    <h2 className="text-[1.65rem] font-black tracking-[-0.04em] text-[var(--retro-ink)]">
                      {copy.stepsTitle}
                    </h2>
                    <p className="user-shell-muted-text text-sm leading-6">
                      {copy.stepsDescription}
                    </p>
                  </div>
                </div>

                <div className="space-y-3">
                  {copy.steps.map((step, index) => (
                    <div key={step} className="user-shell-soft-panel flex items-start gap-3 rounded-[1.2rem] px-4 py-4">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 border-[var(--retro-ink)] bg-[var(--retro-gold)] text-sm font-black text-[var(--retro-ink)]">
                        {index + 1}
                      </span>
                      <p className="text-sm leading-6 text-[var(--retro-ink)]">
                        {step}
                      </p>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="space-y-4">
            <Card className="retro-panel-dark overflow-hidden rounded-[1.95rem] border-none">
              <CardContent className="relative p-6">
                <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(255,213,61,0.16),transparent_32%)]" />
                <div className="relative space-y-4">
                  <span className="retro-badge retro-badge-gold border-none">
                    <TbChecklist className="h-4 w-4" />
                    {copy.reviewEyebrow}
                  </span>

                  <div className="space-y-2">
                    <h2 className="text-[1.7rem] font-black tracking-[-0.04em] text-[var(--retro-panel-dark-soft-text)]">
                      {copy.reviewTitle}
                    </h2>
                    <p className="text-sm leading-6 text-slate-300">
                      {copy.reviewDescription}
                    </p>
                  </div>

                  {referrerId ? (
                    <div className="retro-panel-dark-soft rounded-[1.25rem] px-4 py-4">
                      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--retro-gold)]">
                        {copy.referralLabel}
                      </p>
                      <p className="mt-2 text-lg font-black text-[var(--retro-panel-dark-soft-text)]">
                        #{referrerId}
                      </p>
                    </div>
                  ) : null}
                </div>
              </CardContent>
            </Card>

            {legalDocuments.length > 0 ? (
              legalDocuments.map((document) => (
                <Card
                  key={document.id}
                  className="retro-panel overflow-hidden rounded-[1.6rem] border-none"
                >
                  <CardContent className="retro-ivory-surface relative p-5">
                    <div className="pointer-events-none absolute inset-0 retro-dot-overlay opacity-10" />
                    <div className="relative">
                      <div className="space-y-1">
                        <p className="text-base font-semibold text-[var(--retro-ink)]">
                          {formatLegalSlug(document.slug)}
                        </p>
                        <p className="user-shell-muted-text text-xs">
                          {pageT('auth.legalVersionLabel', {
                            version: document.version,
                          })}
                        </p>
                      </div>

                      <div
                        className="prose prose-sm user-shell-muted-text mt-4 max-h-56 overflow-y-auto"
                        dangerouslySetInnerHTML={{ __html: document.html }}
                      />

                      <label className="mt-4 flex items-start gap-3 text-sm text-[var(--retro-ink)]">
                        <input
                          type="checkbox"
                          name={`accept:${document.id}`}
                          className="mt-1 h-4 w-4 rounded border-[color:var(--user-shell-rail-card-border)]"
                          required
                        />
                        <span>
                          {pageT('auth.legalCheckboxLabel', {
                            slug: formatLegalSlug(document.slug),
                            version: document.version,
                          })}
                        </span>
                      </label>
                    </div>
                  </CardContent>
                </Card>
              ))
            ) : (
              <Card className="retro-panel overflow-hidden rounded-[1.6rem] border-none">
                <CardContent className="retro-ivory-surface user-shell-muted-text p-5 text-sm leading-6">
                  {pageT('auth.legalSectionDescription')}
                </CardContent>
              </Card>
            )}
          </div>
        </form>
      </div>
    </AuthPageShell>
  );
}
