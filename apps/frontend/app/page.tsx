import { AppShellFrame } from '@/modules/app/components/app-shell-frame';
import { CurrentSessionProvider } from '@/modules/app/components/current-session-provider';
import { PublicHomePage } from '@/modules/app/components/public-home-page';
import { UserDashboardPage } from '@/modules/app/components/user-dashboard-page';
import { buildAppShellProps } from '@/modules/app/server/app-shell-props';
import { getCurrentUserSession } from '@/modules/app/server/current-session';
import { getServerTranslations } from '@/lib/i18n/server';
import { redirect } from 'next/navigation';
import type { CurrentUserSessionResponse } from '@reward/shared-types/auth';

export default async function Home() {
  const t = await getServerTranslations();
  const currentSession = await getCurrentUserSession();

  if (currentSession?.legal.requiresAcceptance) {
    redirect('/legal');
  }

  const guestSession: CurrentUserSessionResponse = {
    user: {
      id: 0,
      email: 'guest@laststation.local',
      role: 'user',
      emailVerifiedAt: null,
      phoneVerifiedAt: null,
    },
    session: {
      sessionId: 'guest-home',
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

  if (currentSession) {
    const shellProps = buildAppShellProps(t, currentSession, '/');

    return (
      <CurrentSessionProvider value={currentSession}>
        <AppShellFrame currentSession={currentSession} {...shellProps}>
          <UserDashboardPage />
        </AppShellFrame>
      </CurrentSessionProvider>
    );
  }

  const shellProps = buildAppShellProps(t, guestSession, '/');

  return (
    <AppShellFrame currentSession={guestSession} {...shellProps}>
      <PublicHomePage />
    </AppShellFrame>
  );
}
