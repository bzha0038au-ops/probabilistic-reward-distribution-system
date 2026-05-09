"use client";

import { useLocale, useTranslations } from '@/components/i18n-provider';
import { UserDashboardAccountSection } from './user-dashboard-account-section';
import { userDashboardCopy } from './user-dashboard-copy';

export function PublicHomePage() {
  const locale = useLocale();
  const t = useTranslations();
  const copy = userDashboardCopy[locale];

  return (
    <UserDashboardAccountSection
      copy={copy}
      emailVerified={false}
      phoneVerified={false}
      showGameplayRoutes
      t={t}
    />
  );
}
